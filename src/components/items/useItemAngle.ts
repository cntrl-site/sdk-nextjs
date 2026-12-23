import { ItemAny, KeyframeType } from '@cntrl-site/sdk';
import { useKeyframeValue } from '../../common/useKeyframeValue';

export const useItemAngle = (item: ItemAny, sectionId: string, timelineElement?: HTMLElement | null) => {
  const angle = useKeyframeValue(
    item,
    KeyframeType.Rotation,
    (item, layoutId) => layoutId ? item.area[layoutId].angle : undefined,
    (animator, scroll, value) => value !== undefined ? animator.getRotation({ angle: value }, scroll).angle : undefined,
    sectionId,
    undefined,
    timelineElement
  );
  return angle;
};
