import {Config} from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(95); // premium look: fewer compression artifacts in gradients and grain
Config.setCrf(16);
Config.setOverwriteOutput(true);
Config.setPixelFormat('yuv420p'); // limited-range 4:2:0, the format every platform expects (critic: was yuvj420p full-range)
Config.setColorSpace('bt709'); // HD colour tags (critic: was SD tags → shifted colours on phones)
