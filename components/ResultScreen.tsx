import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Animated, Easing } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../App';
import { LogicGateType, calculateLogicGate, getGateIconName, generateTruthTable } from '../utils/logicGates';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

type ResultScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Result'>;
type ResultScreenRouteProp = RouteProp<RootStackParamList, 'Result'>;

interface ResultScreenProps {
  navigation: ResultScreenNavigationProp;
  route: ResultScreenRouteProp;
}

const ResultScreen: React.FC<ResultScreenProps> = ({ navigation, route }) => {
  const { inputA, inputB, logicGate, source } = route.params;
  const [showSteps, setShowSteps] = useState(false);
  const [pulseAnim] = useState(new Animated.Value(0));
  const [flowAnim] = useState(new Animated.Value(0));

  const output = calculateLogicGate(inputA, inputB, logicGate);
  const truthTable = generateTruthTable(logicGate);

  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.4, 1, 0.4],
  });

  const pulseScale = pulseAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 1.05, 1],
  });

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1000,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
      ])
    ).start();

    if (showSteps) {
      Animated.loop(
        Animated.timing(flowAnim, {
          toValue: 1,
          duration: 2000,
          easing: Easing.linear,
          useNativeDriver: false,
        })
      ).start();
    }
  }, [showSteps]);

  const getOutputLabel = () => {
    return output === '1' ? 'TRUE' : 'FALSE';
  };

  const handleScanAgain = () => {
    if (source === 'scan') {
      navigation.navigate('Scan', { fromResult: true });
    } else {
      navigation.navigate('ManualInput', { fromResult: true });
    }
  };

  const getLogicExplanation = () => {
    const a = inputA;
    const b = inputB;
    const out = output;

    switch (logicGate) {
      case 'AND':
        return `Dalam logika AND, output hanya akan TRUE (1) jika kedua input A dan B adalah 1. Dalam kasus ini: Input A = ${a}, Input B = ${b}, maka hasilnya adalah ${out}.`;
      case 'OR':
        return `Dalam logika OR, output akan TRUE (1) jika salah satu atau kedua input adalah 1. Dalam kasus ini: Input A = ${a}, Input B = ${b}, maka hasilnya adalah ${out}.`;
      case 'NOT':
        return `Dalam logika NOT, output adalah kebalikan dari input A. Input B diabaikan. Dalam kasus ini: Input A = ${a}, maka hasilnya adalah ${out}.`;
      case 'NAND':
        return `Dalam logika NAND (NOT AND), output adalah kebalikan dari AND. Output FALSE (0) hanya jika kedua input adalah 1. Dalam kasus ini: Input A = ${a}, Input B = ${b}, maka hasilnya adalah ${out}.`;
      case 'NOR':
        return `Dalam logika NOR (NOT OR), output adalah kebalikan dari OR. Output TRUE (1) hanya jika kedua input adalah 0. Dalam kasus ini: Input A = ${a}, Input B = ${b}, maka hasilnya adalah ${out}.`;
      case 'XOR':
        return `Dalam logika XOR, output TRUE (1) hanya jika input berbeda. Dalam kasus ini: Input A = ${a}, Input B = ${b}, maka hasilnya adalah ${out}.`;
      default:
        return '';
    }
  };

  const SignalFlowVisualizer = () => {
    const isInputAActive = inputA === '1';
    const isInputBActive = inputB === '1';
    const isOutputActive = output === '1';

    return (
      <View className="mb-6 overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
        <View className="border-b border-gray-100 bg-gray-50/50 px-6 py-4">
          <Text className="text-center text-sm font-bold tracking-wider text-gray-500 uppercase">
            Circuit Simulation
          </Text>
        </View>
        
        <View className="relative h-64 w-full items-center justify-center p-4">
          {/* Connection Lines Layer - Background */}
          <View className="absolute inset-0">
            {/* Trace from Input A to Gate */}
            <View className="absolute top-[25%] h-[2px] bg-gray-200" style={{ left: '20%', width: '30%' }} />
            {isInputAActive && (
              <Animated.View 
                className="absolute top-[25%] h-[2px] bg-blue-500 shadow-sm shadow-blue-500"
                style={{ 
                  left: '20%', 
                  width: flowAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '30%']
                  }) 
                }} 
              />
            )}

            {/* Trace from Input B to Gate */}
            <View className="absolute top-[75%] h-[2px] bg-gray-200" style={{ left: '20%', width: '30%' }} />
            {isInputBActive && (
              <Animated.View 
                className="absolute top-[75%] h-[2px] bg-blue-500 shadow-sm shadow-blue-500"
                style={{ 
                  left: '20%', 
                  width: flowAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '30%']
                  }) 
                }} 
              />
            )}

            {/* Vertical connector for Inputs to Gate center */}
            <View className="absolute left-[50%] top-[25%] h-[50%] w-[2px] bg-gray-200" />
            
            {/* Trace from Gate to Output */}
            <View className="absolute top-[50%] h-[2px] bg-gray-200" style={{ right: '20%', width: '30%' }} />
            {isOutputActive && (
              <Animated.View 
                className="absolute top-[50%] h-[2px] bg-green-500 shadow-sm shadow-green-500"
                style={{ 
                  left: '50%', 
                  width: flowAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '30%']
                  }) 
                }} 
              />
            )}
          </View>

          {/* Components Layer */}
          
          {/* Input A Node */}
          <View className="absolute left-[5%] top-[15%] items-center">
            <Animated.View 
              className={`h-14 w-14 items-center justify-center rounded-2xl border-2 shadow-sm ${
                isInputAActive 
                  ? 'border-blue-500 bg-blue-500 shadow-blue-200' 
                  : 'border-gray-200 bg-white'
              }`}
              style={{ transform: [{ scale: isInputAActive ? pulseScale : 1 }] }}
            >
              <Text className={`text-xl font-bold ${isInputAActive ? 'text-white' : 'text-gray-400'}`}>
                {inputA}
              </Text>
            </Animated.View>
            <Text className="mt-2 text-xs font-semibold text-gray-500">INPUT A</Text>
          </View>

          {/* Input B Node */}
          <View className="absolute left-[5%] bottom-[5%] items-center">
            <Animated.View 
              className={`h-14 w-14 items-center justify-center rounded-2xl border-2 shadow-sm ${
                isInputBActive 
                  ? 'border-blue-500 bg-blue-500 shadow-blue-200' 
                  : 'border-gray-200 bg-white'
              }`}
              style={{ transform: [{ scale: isInputBActive ? pulseScale : 1 }] }}
            >
              <Text className={`text-xl font-bold ${isInputBActive ? 'text-white' : 'text-gray-400'}`}>
                {inputB}
              </Text>
            </Animated.View>
            <Text className="mt-2 text-xs font-semibold text-gray-500">INPUT B</Text>
          </View>

          {/* Logic Gate Component */}
          <View className="absolute left-[42%] top-[38%] items-center z-10">
            <View className="h-20 w-20 items-center justify-center rounded-full bg-white border-4 border-gray-800 shadow-lg">
              <MaterialCommunityIcons 
                name={getGateIconName(logicGate)} 
                size={40} 
                color="#1f2937" 
              />
            </View>
            <View className="mt-2 rounded-full bg-gray-800 px-3 py-1">
              <Text className="text-xs font-bold text-white">{logicGate}</Text>
            </View>
          </View>

          {/* Output Node */}
          <View className="absolute right-[5%] top-[43%] items-center">
            <Animated.View 
              className={`h-16 w-16 items-center justify-center rounded-2xl border-2 shadow-md ${
                isOutputActive 
                  ? 'border-green-500 bg-green-500 shadow-green-200' 
                  : 'border-red-400 bg-white'
              }`}
              style={{ 
                opacity: isOutputActive ? pulseOpacity : 1,
                transform: [{ scale: isOutputActive ? pulseScale : 1 }] 
              }}
            >
              <Text className={`text-2xl font-bold ${isOutputActive ? 'text-white' : 'text-red-400'}`}>
                {output}
              </Text>
            </Animated.View>
            <Text className="mt-2 text-xs font-semibold text-gray-500">OUTPUT</Text>
          </View>
        </View>

        {/* Legend / Status Footer */}
        <View className="flex-row justify-around border-t border-gray-100 bg-gray-50 p-4">
          <View className="flex-row items-center gap-2">
            <View className={`h-2 w-2 rounded-full ${isInputAActive ? 'bg-blue-500' : 'bg-gray-300'}`} />
            <Text className="text-xs text-gray-600">Signal A</Text>
          </View>
          <View className="flex-row items-center gap-2">
            <View className={`h-2 w-2 rounded-full ${isInputBActive ? 'bg-blue-500' : 'bg-gray-300'}`} />
            <Text className="text-xs text-gray-600">Signal B</Text>
          </View>
          <View className="flex-row items-center gap-2">
            <View className={`h-2 w-2 rounded-full ${isOutputActive ? 'bg-green-500' : 'bg-red-400'}`} />
            <Text className="text-xs font-bold text-gray-700">Result</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View className="flex-1 bg-[#f4f8ff]">
      <View className="absolute left-6 top-12 z-50">
        <TouchableOpacity
          className="h-12 w-12 items-center justify-center rounded-full bg-white shadow-lg"
          onPress={() => navigation.goBack()}>
          <Text className="pb-2 text-2xl text-black font-bold">←</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ flexGrow: 1 }}>
        <View className="flex-1 px-6 pt-24">

        {/* Main Container */}
        <View className="mx-auto w-full max-w-md">
          {/* Header */}
          <View className="mb-6">
            <Text className="text-2xl font-bold text-black">LogicLab Vision</Text>
          </View>

          {/* Output Display with Light Bulb */}
          <View className={`mb-6 rounded-2xl p-8 ${
            output === '1' ? 'bg-green-100' : 'bg-red-100'
          }`}>
            <Text className={`mb-4 text-center text-base font-semibold ${
              output === '1' ? 'text-gray-700' : 'text-red-700'
            }`}>
              Output
            </Text>
            <View className="items-center">
              {/* Light Bulb Component */}
              <View className="mb-6 items-center">
                {/* Light Bulb Glass */}
                <Animated.View 
                  className={`h-28 w-28 items-center justify-center rounded-full border-4 ${
                    output === '1' 
                      ? 'border-yellow-400 bg-yellow-400 shadow-2xl shadow-yellow-400/80' 
                      : 'border-gray-500 bg-gray-700 shadow-lg shadow-gray-700/50'
                  }`}
                  style={{
                    opacity: output === '1' ? pulseOpacity : 0.6,
                    transform: [{ scale: output === '1' ? pulseScale : 1 }],
                  }}>
                  {/* Filament */}
                  <View className={`h-16 w-16 items-center justify-center rounded-full ${
                    output === '1' ? 'bg-yellow-300' : 'bg-gray-600'
                  }`}>
                    {output === '1' ? (
                      <>
                        {/* Glowing Filament */}
                        <View className="h-10 w-10 items-center justify-center rounded-full bg-yellow-200">
                          <View className="h-6 w-6 items-center justify-center rounded-full bg-white">
                            <MaterialCommunityIcons name="lightning-bolt" size={20} color="#fbbf24" />
                          </View>
                        </View>
                      </>
                    ) : (
                      <>
                        {/* Off Filament */}
                        <View className="h-8 w-1 rounded bg-gray-500" />
                        <View className="absolute h-1 w-6 rounded bg-gray-500" style={{ transform: [{ rotate: '45deg' }] }} />
                        <View className="absolute h-1 w-6 rounded bg-gray-500" style={{ transform: [{ rotate: '-45deg' }] }} />
                      </>
                    )}
                  </View>
                  
                  {/* Light Rays when ON */}
                  {/* {output === '1' && (
                    <View className="absolute inset-0">
                      <View className="absolute -left-8 -top-8 h-2 w-2 rounded-full bg-yellow-300" />
                      <View className="absolute -right-8 -top-8 h-2 w-2 rounded-full bg-yellow-300" />
                      <View className="absolute -left-10 top-12 h-2 w-2 rounded-full bg-yellow-300" />
                      <View className="absolute -right-10 top-12 h-2 w-2 rounded-full bg-yellow-300" />
                      <View className="absolute left-12 -top-10 h-2 w-2 rounded-full bg-yellow-300" />
                      <View className="absolute right-12 -top-10 h-2 w-2 rounded-full bg-yellow-300" />
                    </View>
                  )} */}
                </Animated.View>
                
                {/* Bulb Connector/Neck */}
                <View className="h-3 w-10 rounded-b border-x-2 border-b-2 border-gray-400 bg-gray-300" />
                
                {/* Bulb Base/Socket */}
                <View className="h-8 w-12 rounded-b-lg border-2 border-gray-400 bg-gray-600">
                  <View className="mx-auto mt-1 h-1 w-10 rounded bg-gray-500" />
                  <View className="mx-auto mt-1 h-1 w-10 rounded bg-gray-500" />
                  <View className="mx-auto mt-1 h-1 w-10 rounded bg-gray-500" />
                </View>
              </View>
              
              {/* Status Display */}
              <View className={`rounded-full px-6 py-2 ${
                output === '1' ? 'bg-green-500' : 'bg-red-500'
              }`}>
                <Text className="text-2xl font-bold text-white">{output}</Text>
              </View>
              <Text className={`mt-2 text-xl font-bold ${
                output === '1' ? 'text-green-700' : 'text-red-700'
              }`}>
                {getOutputLabel()}
              </Text>
            </View>
          </View>

          {!showSteps && (
            <TouchableOpacity
              className="mb-6 rounded-full bg-black px-6 py-4 active:bg-gray-400"
              onPress={() => setShowSteps(true)}>
              <Text className="text-center text-lg font-semibold text-white">Analyze</Text>
            </TouchableOpacity>
          )}

          {showSteps && (
            <View className="mb-6">
              <Text className="mb-4 text-xl font-bold text-black">Analysis Result</Text>
              <Text className="mb-2 text-center text-sm text-gray-600">Gate: {logicGate}</Text>

              <View className="mb-4 flex-row gap-3">
                <View className="flex-1 rounded-xl border-2 border-blue-200 bg-blue-50 p-4">
                  <Text className="mb-1 text-center text-xs text-gray-600">Input A</Text>
                  <Text className="text-center text-3xl font-bold text-black">{inputA}</Text>
                </View>
                <View className="flex-1 rounded-xl border-2 border-blue-200 bg-blue-50 p-4">
                  <Text className="mb-1 text-center text-xs text-gray-600">Input B</Text>
                  <Text className="text-center text-3xl font-bold text-black">{inputB}</Text>
                </View>
              </View>

              <SignalFlowVisualizer />

              <View className="mb-6 rounded-xl bg-green-50 p-4">
                <Text className="mb-3 text-base font-bold text-black">Diagnostics</Text>
                <View className="mb-2 flex-row items-center">
                  <Text className="mr-2 text-green-600">✓</Text>
                  <Text className="text-sm text-gray-700">Data Identified</Text>
                </View>
                <View className="flex-row items-center">
                  <Text className="mr-2 text-green-600">✓</Text>
                  <Text className="text-sm text-gray-700">All Inputs Valid</Text>
                </View>
              </View>

              <View className="mb-6 rounded-xl bg-blue-50 p-4">
                <Text className="mb-3 text-base font-bold text-black">Logic Trace</Text>
                <View className="gap-2">
                  <View className="flex-row items-center">
                    <View className="mr-3 h-6 w-6 items-center justify-center rounded-full bg-blue-500">
                      <Text className="text-xs font-bold text-white">1</Text>
                    </View>
                    <Text className="flex-1 text-sm text-gray-700">Input A = {inputA}</Text>
                  </View>
                  <View className="flex-row items-center">
                    <View className="mr-3 h-6 w-6 items-center justify-center rounded-full bg-blue-500">
                      <Text className="text-xs font-bold text-white">2</Text>
                    </View>
                    <Text className="flex-1 text-sm text-gray-700">Input B = {inputB}</Text>
                  </View>
                  <View className="flex-row items-center">
                    <View className="mr-3 h-6 w-6 items-center justify-center rounded-full bg-blue-500">
                      <Text className="text-xs font-bold text-white">3</Text>
                    </View>
                    <Text className="flex-1 text-sm text-gray-700">Gate = {logicGate}</Text>
                  </View>
                  <View className="flex-row items-center">
                    <View className="mr-3 h-6 w-6 items-center justify-center rounded-full bg-green-500">
                      <Text className="text-xs font-bold text-white">4</Text>
                    </View>
                    <Text className="flex-1 text-sm font-semibold text-gray-700">Output = {output}</Text>
                  </View>
                </View>
              </View>

              <View className="mb-6 rounded-xl bg-yellow-50 p-4">
                <View className="mb-2 flex-row items-center">
                  <Text className="mr-2 text-lg">💡</Text>
                  <Text className="text-base font-bold text-black">Penjelasan</Text>
                </View>
                <Text className="text-sm leading-5 text-gray-700">
                  {getLogicExplanation()}
                </Text>
              </View>

              <View className="mb-6 rounded-xl bg-gray-50 p-4">
                <Text className="mb-3 text-center text-base font-bold text-black">Truth Table</Text>
                <View className="overflow-hidden rounded-lg bg-white">
                  <View className="flex-row border-b-2 border-gray-800 bg-gray-800">
                    <View className="flex-1 border-r border-gray-600 p-3">
                      <Text className="text-center font-bold text-white">A</Text>
                    </View>
                    <View className="flex-1 border-r border-gray-600 p-3">
                      <Text className="text-center font-bold text-white">B</Text>
                    </View>
                    <View className="flex-1 p-3">
                      <Text className="text-center font-bold text-white">OUTPUT</Text>
                    </View>
                  </View>

                  {truthTable.map((row, idx) => {
                    const isCurrentInput = row.inputA === inputA && row.inputB === inputB;
                    return (
                      <View
                        key={idx}
                        className={`flex-row border-b border-gray-200 ${
                          isCurrentInput ? 'bg-green-100' : idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'
                        }`}>
                        <View className="flex-1 border-r border-gray-200 p-3">
                          <Text className="text-center text-black">{row.inputA}</Text>
                        </View>
                        <View className="flex-1 border-r border-gray-200 p-3">
                          <Text className="text-center text-black">{row.inputB}</Text>
                        </View>
                        <View className="flex-1 p-3">
                          <Text
                            className={`text-center font-bold ${
                              isCurrentInput ? 'text-green-700' : 'text-black'
                            }`}>
                            {row.output}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>

              <TouchableOpacity
                className="rounded-full border-2 border-gray-300 bg-white px-6 py-4 active:bg-gray-50 shadow-lg"
                onPress={() => setShowSteps(false)}>
                <Text className="text-center text-lg font-semibold text-black">Hide Step</Text>
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity
            className="mb-16 rounded-full bg-white px-6 py-4 active:bg-gray-50 border-2 border-gray-300 shadow-lg"
            onPress={handleScanAgain}>
            <Text className="text-center text-lg font-semibold text-black ">
              {source === 'scan' ? 'Scan Again' : 'Try Again'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  </View>
  );
};

export default ResultScreen;

