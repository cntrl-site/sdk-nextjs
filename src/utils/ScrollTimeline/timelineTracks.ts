import { KeyframeType } from '@cntrl-site/sdk';

export interface TimelineTrack {
  stateKey: string;
  read: (value: Record<string, number>) => number;
  css: (value: number) => Keyframe;
}

export const timelineTracks: Partial<Record<KeyframeType, TimelineTrack>> = {
  [KeyframeType.Scale]: {
    stateKey: 'scale',
    read: value => value.scale,
    css: value => ({ transform: `scale(${value})` })
  },
  [KeyframeType.Rotation]: {
    stateKey: 'angle',
    read: value => value.angle,
    css: value => ({ transform: `rotate(${value}deg)` })
  },
  [KeyframeType.Opacity]: {
    stateKey: 'opacity',
    read: value => value.opacity,
    css: value => ({ opacity: String(value) })
  },
  [KeyframeType.Blur]: {
    stateKey: 'blur',
    read: value => value.blur,
    css: value => ({ filter: `blur(${value * 100}vw)` })
  },
  [KeyframeType.BackdropBlur]: {
    stateKey: 'backdropBlur',
    read: value => value.backdropBlur,
    css: value => ({ backdropFilter: `blur(${value * 100}vw)` })
  }
};
