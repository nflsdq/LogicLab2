import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-react-native';
import { bundleResourceIO, decodeJpeg } from '@tensorflow/tfjs-react-native';
import { File } from 'expo-file-system';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

// Model asset references with error handling
let inputModelJSON: any = null;
let inputModelWeights: any = null;
let gateModelJSON: any = null;
let gateModelWeights: any = null;
let modelAssetsLoaded = false;

// Load model assets safely
const loadModelAssets = () => {
  if (modelAssetsLoaded) return;
  
  try {
    console.log('Loading model assets...');
    inputModelJSON = require('../assets/models/input-model/model.json');
    inputModelWeights = require('../assets/models/input-model/weights.bin');
    console.log('Input model assets loaded');
    
    gateModelJSON = require('../assets/models/gate-model/model.json');
    gateModelWeights = require('../assets/models/gate-model/weights.bin');
    console.log('Gate model assets loaded');
    
    modelAssetsLoaded = true;
    console.log('All model assets loaded successfully');
  } catch (error) {
    console.error('Failed to load model assets:', error);
    if (error instanceof Error) {
      console.error('Asset load error details:', {
        name: error.name,
        message: error.message,
      });
    }
  }
};

// Initialize assets on module load
loadModelAssets();

// Labels sesuai metadata.json
const INPUT_LABELS = ['0', '1'];
const GATE_LABELS = ['NOT', 'AND', 'OR'];
const IMAGE_SIZE = 224;

// Cached models
let cachedInputModel: tf.LayersModel | null = null;
let cachedGateModel: tf.LayersModel | null = null;

/**
 * Initialize TensorFlow.js backend
 */
export const initTensorFlow = async (): Promise<boolean> => {
  try {
    console.log('Initializing TensorFlow.js...');
    console.log('Available backends:', Object.keys(tf.engine().registryFactory));
    
    await tf.ready();
    
    const backend = tf.getBackend();
    console.log('TensorFlow.js ready with backend:', backend);
    console.log('Initial memory state:', JSON.stringify(tf.memory()));
    
    // Verify model assets are loaded
    if (!modelAssetsLoaded) {
      console.warn('Model assets were not loaded on init, attempting reload...');
      loadModelAssets();
    }
    
    return true;
  } catch (error) {
    console.error('Error initializing TensorFlow:', error);
    if (error instanceof Error) {
      console.error('TensorFlow init error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack,
      });
    }
    return false;
  }
};

/**
 * Load the Input classification model (0 or 1)
 */
export const loadInputModel = async (): Promise<tf.LayersModel | null> => {
  try {
    if (cachedInputModel) {
      console.log('Using cached input model');
      return cachedInputModel;
    }

    // Ensure assets are loaded
    if (!inputModelJSON || !inputModelWeights) {
      console.error('Input model assets not available. Attempting to reload...');
      loadModelAssets();
      
      if (!inputModelJSON || !inputModelWeights) {
        console.error('Input model assets still not available after reload');
        return null;
      }
    }

    console.log('Loading input model...');
    console.log('Current TensorFlow backend:', tf.getBackend());
    console.log('Memory before load:', JSON.stringify(tf.memory()));
    
    const model = await tf.loadLayersModel(
      bundleResourceIO(inputModelJSON, inputModelWeights)
    );
    
    cachedInputModel = model;
    console.log('Input model loaded successfully');
    console.log('Memory after load:', JSON.stringify(tf.memory()));
    
    // Warm up with error handling
    try {
      const dummyInput = tf.zeros([1, IMAGE_SIZE, IMAGE_SIZE, 3]);
      model.predict(dummyInput);
      dummyInput.dispose();
      console.log('Input model warmed up');
    } catch (warmupError) {
      console.warn('Input model warmup failed (non-critical):', warmupError);
    }
    
    return model;
  } catch (error) {
    console.error('Error loading input model:', error);
    if (error instanceof Error) {
      console.error('Input model error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack,
      });
    }
    return null;
  }
};

/**
 * Load the Gate classification model (NOT, AND, OR)
 */
export const loadGateModel = async (): Promise<tf.LayersModel | null> => {
  try {
    if (cachedGateModel) {
      console.log('Using cached gate model');
      return cachedGateModel;
    }

    // Ensure assets are loaded
    if (!gateModelJSON || !gateModelWeights) {
      console.error('Gate model assets not available. Attempting to reload...');
      loadModelAssets();
      
      if (!gateModelJSON || !gateModelWeights) {
        console.error('Gate model assets still not available after reload');
        return null;
      }
    }

    console.log('Loading gate model...');
    console.log('Current TensorFlow backend:', tf.getBackend());
    console.log('Memory before load:', JSON.stringify(tf.memory()));
    
    const model = await tf.loadLayersModel(
      bundleResourceIO(gateModelJSON, gateModelWeights)
    );
    
    cachedGateModel = model;
    console.log('Gate model loaded successfully');
    console.log('Memory after load:', JSON.stringify(tf.memory()));
    
    // Warm up with error handling
    try {
      const dummyInput = tf.zeros([1, IMAGE_SIZE, IMAGE_SIZE, 3]);
      model.predict(dummyInput);
      dummyInput.dispose();
      console.log('Gate model warmed up');
    } catch (warmupError) {
      console.warn('Gate model warmup failed (non-critical):', warmupError);
    }
    
    return model;
  } catch (error) {
    console.error('Error loading gate model:', error);
    if (error instanceof Error) {
      console.error('Gate model error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack,
      });
    }
    return null;
  }
};

/**
 * Preprocess image tensor for Teachable Machine model
 */
const preprocessTensor = (imageTensor: tf.Tensor3D): tf.Tensor4D => {
  return tf.tidy(() => {
    const floatImg = imageTensor.toFloat();
    const normalized = floatImg.div(127.5).sub(1);
    const batched = normalized.expandDims(0) as tf.Tensor4D;
    return batched;
  });
};

/**
 * Process image: center crop + resize
 */
const processImage = async (imageUri: string): Promise<{
  file: File;
  bytes: Uint8Array;
}> => {
  // Get image info for center crop
  const imageInfo = await manipulateAsync(imageUri, []);
  const { width, height } = imageInfo;
  console.log(`Original size: ${width}x${height}`);
  
  // Calculate center crop (square)
  const size = Math.min(width, height);
  const originX = Math.floor((width - size) / 2);
  const originY = Math.floor((height - size) / 2);
  
  // Center crop + resize
  const manipulated = await manipulateAsync(
    imageUri,
    [
      { crop: { originX, originY, width: size, height: size } },
      { resize: { width: IMAGE_SIZE, height: IMAGE_SIZE } },
    ],
    { compress: 0.8, format: SaveFormat.JPEG }
  );
  
  // Create File instance and read bytes using new API
  const file = new File(manipulated.uri);
  const bytes = await file.bytes();
  
  return { file, bytes };
};

/**
 * Generic prediction function
 */
const predict = async (
  model: tf.LayersModel,
  imageUri: string,
  labels: string[]
): Promise<{
  label: string;
  confidence: number;
  probabilities: { label: string; probability: number }[];
} | null> => {
  try {
    const startTime = Date.now();
    console.log('Starting prediction...');
    
    // Process image
    const processStart = Date.now();
    const { file, bytes } = await processImage(imageUri);
    console.log(`Image processing took: ${Date.now() - processStart}ms`);
    
    // Decode to tensor
    const decodeStart = Date.now();
    const imageTensor = decodeJpeg(bytes) as tf.Tensor3D;
    console.log(`Decode took: ${Date.now() - decodeStart}ms`);
    
    // Preprocess
    const processedImage = preprocessTensor(imageTensor);
    
    // Run prediction
    const inferenceStart = Date.now();
    const prediction = model.predict(processedImage) as tf.Tensor;
    const probabilities = await prediction.data();
    console.log(`Inference took: ${Date.now() - inferenceStart}ms`);
    
    // Cleanup tensors
    imageTensor.dispose();
    processedImage.dispose();
    prediction.dispose();
    
    // Cleanup temp file using new File API
    try {
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Ignore
    }
    
    // Find max probability index
    let maxIndex = 0;
    let maxProb = probabilities[0];
    for (let i = 1; i < probabilities.length; i++) {
      if (probabilities[i] > maxProb) {
        maxProb = probabilities[i];
        maxIndex = i;
      }
    }
    
    const totalTime = Date.now() - startTime;
    console.log(`Total prediction time: ${totalTime}ms`);
    console.log('Result:', {
      label: labels[maxIndex],
      confidence: maxProb,
      probabilities: Array.from(probabilities),
    });
    
    return {
      label: labels[maxIndex],
      confidence: maxProb,
      probabilities: labels.map((label, index) => ({
        label,
        probability: probabilities[index],
      })),
    };
  } catch (error) {
    console.error('Error during prediction:', error);
    return null;
  }
};

/**
 * Predict input value (0 or 1) from image URI
 */
export const predictInput = async (
  model: tf.LayersModel,
  imageUri: string
) => {
  return predict(model, imageUri, INPUT_LABELS);
};

/**
 * Predict gate type (NOT, AND, OR) from image URI
 */
export const predictGate = async (
  model: tf.LayersModel,
  imageUri: string
) => {
  return predict(model, imageUri, GATE_LABELS);
};

/**
 * Get memory info for debugging
 */
export const getMemoryInfo = (): tf.MemoryInfo => {
  return tf.memory();
};

/**
 * Check if model assets are loaded (for debugging)
 */
export const areAssetsLoaded = (): {
  inputModel: boolean;
  gateModel: boolean;
  allLoaded: boolean;
} => {
  return {
    inputModel: inputModelJSON !== null && inputModelWeights !== null,
    gateModel: gateModelJSON !== null && gateModelWeights !== null,
    allLoaded: modelAssetsLoaded,
  };
};

/**
 * Dispose all models and free memory
 */
export const disposeModels = (): void => {
  if (cachedInputModel) {
    cachedInputModel.dispose();
    cachedInputModel = null;
    console.log('Input model disposed');
  }
  if (cachedGateModel) {
    cachedGateModel.dispose();
    cachedGateModel = null;
    console.log('Gate model disposed');
  }
};
