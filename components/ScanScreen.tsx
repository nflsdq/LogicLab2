import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import * as tf from '@tensorflow/tfjs';
import { RootStackParamList } from '../App';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  initTensorFlow,
  loadInputModel,
  loadGateModel,
  predictInput,
  predictGate,
} from '../utils/tensorflowModel';

type ScanScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Scan'>;
type ScanScreenRouteProp = RouteProp<RootStackParamList, 'Scan'>;

interface ScanScreenProps {
  navigation: ScanScreenNavigationProp;
  route: ScanScreenRouteProp;
}

const ScanScreen: React.FC<ScanScreenProps> = ({ navigation, route }) => {
  const [facing, setFacing] = useState<CameraType>('back');
  const [permission, requestPermission] = useCameraPermissions();
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [scanStep, setScanStep] = useState<'input-a' | 'input-b' | 'logic-gate'>('input-a');
  const [scannedData, setScannedData] = useState<{
    inputA?: string;
    inputB?: string;
    logicGate?: string;
  }>({});
  const cameraRef = useRef<CameraView>(null);
  const fromResult = route?.params?.fromResult ?? false;

  // TensorFlow states
  const [isModelLoading, setIsModelLoading] = useState(true);
  const [inputModel, setInputModel] = useState<tf.LayersModel | null>(null);
  const [gateModel, setGateModel] = useState<tf.LayersModel | null>(null);
  const [isPredicting, setIsPredicting] = useState(false);
  const [lastPrediction, setLastPrediction] = useState<{
    label: string;
    confidence: number;
  } | null>(null);

  // Initialize TensorFlow and load both models
  useEffect(() => {
    let isMounted = true;

    const initModels = async () => {
      try {
        setIsModelLoading(true);
        
        // Initialize TensorFlow.js
        const tfReady = await initTensorFlow();
        if (!tfReady || !isMounted) return;
        
        // Load both models in parallel
        const [loadedInputModel, loadedGateModel] = await Promise.all([
          loadInputModel(),
          loadGateModel(),
        ]);
        
        if (isMounted) {
          if (loadedInputModel) {
            setInputModel(loadedInputModel);
            console.log('Input model ready');
          }
          if (loadedGateModel) {
            setGateModel(loadedGateModel);
            console.log('Gate model ready');
          }
        }
      } catch (error) {
        console.error('Error initializing models:', error);
        if (isMounted) {
          Alert.alert(
            'Error',
            'Gagal memuat model AI. Pastikan koneksi internet stabil.'
          );
        }
      } finally {
        if (isMounted) {
          setIsModelLoading(false);
        }
      }
    };

    initModels();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleBackPress = () => {
    if (fromResult) {
      navigation.navigate('Home');
      return;
    }
    navigation.goBack();
  };

  if (!permission) {
    return <View />;
  }

  if (!permission.granted) {
    return (
      <View className="flex-1 items-center justify-center bg-[#f4f8ff] px-6">
        <View className="items-center rounded-3xl bg-white p-8 shadow-lg">
          <MaterialCommunityIcons name="camera-off" size={64} color="#6b7280" />
          <Text className="mt-6 text-center text-xl font-bold text-black">
            Izin Kamera Diperlukan
          </Text>
          <Text className="mt-2 text-center text-base text-gray-600">
            Aplikasi memerlukan izin kamera untuk melakukan scan logic gate dan input.
          </Text>
          <TouchableOpacity
            className="mt-8 rounded-full bg-black px-8 py-4 shadow-lg active:bg-gray-800"
            onPress={requestPermission}>
            <Text className="text-center text-lg font-semibold text-white">
              Berikan Izin Kamera
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const handleStartCamera = () => {
    if (isModelLoading) {
      Alert.alert('Mohon Tunggu', 'Model AI sedang dimuat...');
      return;
    }
    setIsCameraActive(true);
    setLastPrediction(null);
  };

  const handleCapture = async () => {
    if (!cameraRef.current) {
      Alert.alert('Error', 'Kamera tidak siap');
      return;
    }

    // Check if correct model is available
    if ((scanStep === 'input-a' || scanStep === 'input-b') && !inputModel) {
      Alert.alert('Error', 'Input model tidak tersedia');
      return;
    }
    if (scanStep === 'logic-gate' && !gateModel) {
      Alert.alert('Error', 'Gate model tidak tersedia');
      return;
    }

    try {
      setIsPredicting(true);

      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.5,
        skipProcessing: true,
      });

      if (!photo?.uri) {
        throw new Error('Gagal mengambil foto');
      }

      // Use AI model for input prediction (step input-a and input-b)
      if (scanStep === 'input-a' || scanStep === 'input-b') {
        const result = await predictInput(inputModel!, photo.uri);

        if (!result) {
          throw new Error('Gagal melakukan prediksi input');
        }

        setLastPrediction({
          label: result.label,
          confidence: result.confidence,
        });

        const confidencePercent = (result.confidence * 100).toFixed(1);

        if (scanStep === 'input-a') {
          setScannedData({ ...scannedData, inputA: result.label });
          Alert.alert(
            'Scan Berhasil ✓',
            `Input A: ${result.label}\nKonfiden: ${confidencePercent}%`,
            [
              {
                text: 'Lanjut ke Input B',
                onPress: () => {
                  setScanStep('input-b');
                  setIsCameraActive(false);
                  setLastPrediction(null);
                },
              },
            ]
          );
        } else if (scanStep === 'input-b') {
          setScannedData({ ...scannedData, inputB: result.label });
          Alert.alert(
            'Scan Berhasil ✓',
            `Input B: ${result.label}\nKonfiden: ${confidencePercent}%`,
            [
              {
                text: 'Lanjut ke Logic Gate',
                onPress: () => {
                  setScanStep('logic-gate');
                  setIsCameraActive(false);
                  setLastPrediction(null);
                },
              },
            ]
          );
        }
      } else if (scanStep === 'logic-gate') {
        // Use AI model for gate prediction
        const result = await predictGate(gateModel!, photo.uri);

        if (!result) {
          throw new Error('Gagal melakukan prediksi gate');
        }

        setLastPrediction({
          label: result.label,
          confidence: result.confidence,
        });

        const confidencePercent = (result.confidence * 100).toFixed(1);
        const updatedData = { ...scannedData, logicGate: result.label };
        setScannedData(updatedData);
        setIsCameraActive(false);

        Alert.alert(
          'Scan Selesai! 🎉',
          `Logic Gate: ${result.label}\nKonfiden: ${confidencePercent}%\n\nInput A: ${updatedData.inputA}\nInput B: ${updatedData.inputB}`,
          [
            {
              text: 'Lihat Hasil',
              onPress: () => {
                navigation.navigate('Result', {
                  inputA: updatedData.inputA || '0',
                  inputB: updatedData.inputB || '0',
                  logicGate: result.label as any,
                  source: 'scan',
                });
              },
            },
          ]
        );
      }
    } catch (error) {
      console.error('Capture error:', error);
      Alert.alert('Error', 'Gagal mengambil atau memproses foto');
    } finally {
      setIsPredicting(false);
    }
  };

  const handleCloseCamera = () => {
    setIsCameraActive(false);
    setLastPrediction(null);
  };

  const getStepTitle = () => {
    switch (scanStep) {
      case 'input-a':
        return 'Scan Input A';
      case 'input-b':
        return 'Scan Input B';
      case 'logic-gate':
        return 'Scan Logic Gate';
      default:
        return '';
    }
  };

  const getStepDescription = () => {
    switch (scanStep) {
      case 'input-a':
        return 'Arahkan kamera ke kartu input pertama (0 atau 1)';
      case 'input-b':
        return 'Arahkan kamera ke kartu input kedua (0 atau 1)';
      case 'logic-gate':
        return 'Arahkan kamera ke kartu logic gate (NOT, AND, OR)';
      default:
        return '';
    }
  };

  const getCurrentStep = () => {
    switch (scanStep) {
      case 'input-a':
        return '1';
      case 'input-b':
        return '2';
      case 'logic-gate':
        return '3';
      default:
        return '1';
    }
  };

  const getModelStatus = () => {
    const inputReady = inputModel !== null;
    const gateReady = gateModel !== null;
    
    if (inputReady && gateReady) {
      return { text: 'AI Ready', color: 'bg-green-500/90', icon: 'robot' };
    } else if (inputReady || gateReady) {
      return { text: 'AI Partial', color: 'bg-yellow-500/90', icon: 'robot-confused' };
    }
    return { text: 'Loading AI...', color: 'bg-gray-500/90', icon: 'robot-off' };
  };

  // Loading screen while models are loading
  if (isModelLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-[#f4f8ff]">
        <View className="items-center rounded-3xl bg-white p-8 shadow-lg">
          <ActivityIndicator size="large" color="#000" />
          <Text className="mt-6 text-xl font-bold text-black">
            Memuat Model AI...
          </Text>
          <Text className="mt-2 text-center text-sm text-gray-500">
            Mempersiapkan AI untuk{'\n'}deteksi logic gate dan input
          </Text>
        </View>
      </View>
    );
  }

  if (isCameraActive) {
    const modelStatus = getModelStatus();
    
    return (
      <View className="flex-1 bg-black">
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFillObject}
          facing={facing}>
          {/* Camera Overlay */}
          <View className="flex-1 justify-between bg-black/20 p-6">
            <View className="items-center pt-12">
              <View className="flex-row items-center justify-center gap-2 rounded-full bg-black/50 px-4 py-2 backdrop-blur-md">
                <Text className="text-xl font-bold text-white shadow-sm">{getStepTitle()}</Text>
              </View>
              <Text className="mt-2 text-center text-sm font-medium text-white shadow-sm text-shadow">
                {getStepDescription()}
              </Text>
              
              <View className={`mt-3 flex-row items-center gap-2 rounded-full ${modelStatus.color} px-3 py-1`}>
                <MaterialCommunityIcons name={modelStatus.icon as any} size={14} color="white" />
                <Text className="text-xs font-bold text-white">{modelStatus.text}</Text>
              </View>
            </View>

            <View className="items-center justify-center">
              {/* Scanning Frame */}
              <View className="relative h-72 w-72">
                <View className="absolute left-0 top-0 h-8 w-8 border-l-4 border-t-4 border-white" />
                <View className="absolute right-0 top-0 h-8 w-8 border-r-4 border-t-4 border-white" />
                <View className="absolute bottom-0 left-0 h-8 w-8 border-b-4 border-l-4 border-white" />
                <View className="absolute bottom-0 right-0 h-8 w-8 border-b-4 border-r-4 border-white" />
                <View className="flex-1 bg-transparent" />
                
                {/* Prediction Result Overlay */}
                {lastPrediction && (
                  <View className="absolute -bottom-24 left-0 right-0 items-center">
                     <View className="rounded-xl bg-green-500 px-6 py-3 shadow-lg">
                      <Text className="text-center text-lg font-bold text-white">
                        {lastPrediction.label}
                      </Text>
                      <Text className="text-center text-xs font-medium text-white/90">
                        Confidence: {(lastPrediction.confidence * 100).toFixed(1)}%
                      </Text>
                    </View>
                  </View>
                )}
              </View>

              {/* Previous Steps Indicators */}
              {(scannedData.inputA || scannedData.inputB) && (
                <View className="absolute -top-32 flex-row gap-2">
                  {scannedData.inputA && (
                    <View className="rounded-lg bg-blue-500/80 px-3 py-1 backdrop-blur-sm">
                      <Text className="text-xs font-bold text-white">A: {scannedData.inputA}</Text>
                    </View>
                  )}
                  {scannedData.inputB && (
                    <View className="rounded-lg bg-blue-500/80 px-3 py-1 backdrop-blur-sm">
                      <Text className="text-xs font-bold text-white">B: {scannedData.inputB}</Text>
                    </View>
                  )}
                </View>
              )}
            </View>

            {/* Controls */}
            <View className="items-center pb-8">
              <View className="flex-row items-center justify-center gap-8">
                <TouchableOpacity
                  className="h-12 w-12 items-center justify-center rounded-full bg-black/40 backdrop-blur-md"
                  onPress={handleCloseCamera}
                  disabled={isPredicting}>
                  <MaterialCommunityIcons name="close" size={24} color="white" />
                </TouchableOpacity>

                {isPredicting ? (
                  <View className="h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-white/30">
                    <ActivityIndicator size="large" color="#fff" />
                  </View>
                ) : (
                  <TouchableOpacity
                    className="h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-white/30 active:scale-95 transition-transform"
                    onPress={handleCapture}
                    disabled={isPredicting}>
                    <View className="h-16 w-16 rounded-full bg-white shadow-lg" />
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  className="h-12 w-12 items-center justify-center rounded-full bg-black/40 backdrop-blur-md"
                  onPress={() => setFacing(current => (current === 'back' ? 'front' : 'back'))}
                  disabled={isPredicting}>
                  <MaterialCommunityIcons name="camera-flip" size={24} color="white" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </CameraView>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#f4f8ff]">
      <View className="absolute left-6 top-12 z-50">
        <TouchableOpacity
          className="h-12 w-12 items-center justify-center rounded-full bg-white shadow-lg"
          onPress={handleBackPress}>
          <Text className="pb-2 text-2xl font-bold text-black">←</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ flexGrow: 1 }}>
        <View className="flex-1 px-6 pt-32 pb-10">
          <View className="mx-auto w-full max-w-md">
            {/* Header Section */}
            <View className="mb-8">
              <View className="flex-row items-end justify-between">
                <View>
                  <Text className="text-2xl font-bold text-black">LogicLab Vision</Text>
                </View>
                <View className="flex-row items-center gap-2 rounded-full bg-white px-3 py-1 shadow-sm border border-gray-100">
                  <View className={`h-2 w-2 rounded-full ${inputModel && gateModel ? 'bg-green-500' : 'bg-yellow-500'}`} />
                  <Text className="text-xs font-medium text-gray-600">
                    AI Ready
                  </Text>
                </View>
              </View>
              <Text className="mt-2 text-base text-gray-600">
                Step {getCurrentStep()} of 3: {getStepTitle()}
              </Text>
            </View>

            {/* Progress Bar */}
            <View className="mb-8 h-2 w-full overflow-hidden rounded-full bg-gray-200">
              <View
                className="h-full bg-black transition-all duration-500 ease-in-out"
                style={{
                  width:
                    scanStep === 'input-a'
                      ? '33%'
                      : scanStep === 'input-b'
                        ? '66%'
                        : '100%',
                }}
              />
            </View>

            {/* Current Step Card */}
            <View className="mb-6 overflow-hidden rounded-3xl bg-white p-6 shadow-sm border border-gray-100">
              <View className="mb-6 items-center">
                <View className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-blue-50">
                  <MaterialCommunityIcons 
                    name={scanStep === 'logic-gate' ? 'gate-nand' : 'numeric-1-box-outline'} 
                    size={40} 
                    color="#2563eb" 
                  />
                </View>
                <Text className="text-center text-xl font-bold text-black">{getStepTitle()}</Text>
                <Text className="mt-2 text-center text-sm text-gray-500">{getStepDescription()}</Text>
              </View>

              <TouchableOpacity
                className="w-full flex-row items-center justify-center gap-2 rounded-2xl bg-black py-4 shadow-lg active:bg-gray-800"
                onPress={handleStartCamera}
                disabled={isModelLoading}>
                <MaterialCommunityIcons name="camera" size={20} color="white" />
                <Text className="text-lg font-semibold text-white">
                  {isModelLoading ? 'Memuat AI...' : 'Buka Kamera'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Results Summary */}
            {(scannedData.inputA || scannedData.inputB) && (
              <View className="rounded-3xl bg-white p-6 shadow-sm border border-gray-100">
                <Text className="mb-4 text-base font-bold text-black">Hasil Scan Sementara</Text>
                <View className="gap-3">
                  {scannedData.inputA && (
                    <View className="flex-row items-center rounded-xl bg-gray-50 p-4 border border-gray-100">
                      <View className="mr-4 h-10 w-10 items-center justify-center rounded-full bg-blue-100">
                        <Text className="font-bold text-blue-700">A</Text>
                      </View>
                      <View className="flex-1">
                        <Text className="text-xs text-gray-500">Input A</Text>
                        <Text className="text-lg font-bold text-black">{scannedData.inputA}</Text>
                      </View>
                      <MaterialCommunityIcons name="check-circle" size={24} color="#22c55e" />
                    </View>
                  )}

                  {scannedData.inputB && (
                    <View className="flex-row items-center rounded-xl bg-gray-50 p-4 border border-gray-100">
                      <View className="mr-4 h-10 w-10 items-center justify-center rounded-full bg-blue-100">
                        <Text className="font-bold text-blue-700">B</Text>
                      </View>
                      <View className="flex-1">
                        <Text className="text-xs text-gray-500">Input B</Text>
                        <Text className="text-lg font-bold text-black">{scannedData.inputB}</Text>
                      </View>
                      <MaterialCommunityIcons name="check-circle" size={24} color="#22c55e" />
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* Instruction Tip */}
            <View className="mt-6 flex-row items-start gap-3 rounded-xl bg-blue-50 p-4">
              <MaterialCommunityIcons name="information" size={24} color="#2563eb" />
              <Text className="flex-1 text-sm leading-5 text-blue-900">
                Pastikan pencahayaan cukup dan kartu terlihat jelas di dalam frame kamera untuk hasil deteksi terbaik.
              </Text>
            </View>

          </View>
        </View>
      </ScrollView>
    </View>
  );
};

export default ScanScreen;
