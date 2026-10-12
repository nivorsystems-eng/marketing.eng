import {Config} from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(95); // premium look: fewer compression artifacts in gradients and grain
Config.setCrf(16);
Config.setOverwriteOutput(true);
