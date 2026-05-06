/**
 * imageClassifier.js
 * Classifies a disaster image using MobileNet (pretrained on ImageNet).
 * Maps ImageNet labels → disaster types using keyword matching.
 * Uses pure-JS @tensorflow/tfjs (no native build required).
 */

const tf      = require('@tensorflow/tfjs');
const mobilenet = require('@tensorflow-models/mobilenet');
const sharp   = require('sharp');
const fs      = require('fs');

// ── Model singleton ────────────────────────────────────────────────────────
let model = null;
let modelLoading = null;

async function getModel() {
  if (model) return model;
  if (modelLoading) return modelLoading; // prevent parallel loads
  console.log('[ImageAI] Loading MobileNet model...');
  modelLoading = mobilenet.load({ version: 2, alpha: 1.0 });
  model = await modelLoading;
  console.log('[ImageAI] MobileNet model ready.');
  return model;
}

// ── Label → Disaster type mapping ─────────────────────────────────────────
// MobileNet returns ImageNet labels; we map them to disaster categories.
const LABEL_MAP = [
  { type: 'Wildfire',          keywords: ['fire', 'flame', 'blaze', 'smoke', 'wildfire', 'conflagration', 'burning', 'bonfire', 'firework'] },
  { type: 'Flood',             keywords: ['flood', 'water', 'river', 'lake', 'ocean', 'sea', 'wave', 'dam', 'waterfall', 'swamp', 'marsh', 'inundation', 'rain', 'storm drain'] },
  { type: 'Earthquake',        keywords: ['earthquake', 'rubble', 'debris', 'crack', 'fault', 'seismic', 'ruin', 'wreckage', 'collapsed'] },
  { type: 'Hurricane',         keywords: ['hurricane', 'cyclone', 'typhoon', 'storm', 'tornado', 'twister', 'funnel', 'cloud', 'lightning', 'thunder'] },
  { type: 'Landslide',         keywords: ['landslide', 'mudslide', 'avalanche', 'rockslide', 'mud', 'slope', 'mountain', 'cliff', 'boulder'] },
  { type: 'Building Collapse', keywords: ['collapse', 'wreck', 'ruin', 'destruction', 'demolished', 'broken wall', 'rubble', 'debris'] },
  { type: 'Chemical Spill',    keywords: ['chemical', 'toxic', 'hazmat', 'gas', 'pollution', 'contamination', 'spill', 'leak', 'factory', 'industrial'] },
];

/**
 * Map MobileNet predictions to a disaster type.
 * @param {Array<{className: string, probability: number}>} predictions
 * @returns {{ disasterType: string, confidence: number, rawLabel: string }}
 */
function mapToDisasterType(predictions) {
  for (const pred of predictions) {
    const label = pred.className.toLowerCase();
    for (const { type, keywords } of LABEL_MAP) {
      if (keywords.some(kw => label.includes(kw))) {
        return {
          disasterType: type,
          confidence: Math.round(pred.probability * 100),
          rawLabel: pred.className,
        };
      }
    }
  }
  // No match — return top prediction as-is
  return {
    disasterType: 'Unknown',
    confidence: Math.round((predictions[0]?.probability ?? 0) * 100),
    rawLabel: predictions[0]?.className ?? 'N/A',
  };
}

// ── Main classify function ─────────────────────────────────────────────────
/**
 * Classify a disaster image from a file path.
 * @param {string} filePath  Absolute path to the uploaded image
 * @returns {Promise<{ disasterType, confidence, rawLabel, allPredictions }>}
 */
async function classifyImage(filePath) {
  // 1. Preprocess: resize to 224×224 RGB using sharp, get raw pixel buffer
  const { data, info } = await sharp(filePath)
    .resize(224, 224)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // 2. Build a TF tensor [1, 224, 224, 3]
  const tensor = tf.tensor4d(new Uint8Array(data), [1, info.height, info.width, info.channels]);

  // 3. Run MobileNet inference
  const net = await getModel();
  const predictions = await net.classify(tensor, 5); // top-5 predictions
  tensor.dispose();

  // 4. Map to disaster type
  const result = mapToDisasterType(predictions);

  return {
    ...result,
    allPredictions: predictions.map(p => ({
      label: p.className,
      confidence: Math.round(p.probability * 100),
    })),
  };
}

module.exports = { classifyImage, getModel };
