import React from 'react';
import {Composition} from 'remotion';
import {Overlay} from './Overlay';
export const Root: React.FC = () => <Composition id="Overlay" component={Overlay} durationInFrames={2640} fps={60} width={2560} height={1440} />;
