import { ArticleItemType, ItemAny, KeyframeType } from '@cntrl-site/sdk';
import { useContext, useEffect, useMemo, useState } from 'react';
import { ArticleRectContext } from '../provider/ArticleRectContext';
import { KeyframesContext } from '../provider/KeyframesContext';
import { useInteractionsRegistry } from '../provider/InteractionsContext';
import { useLayoutContext } from '../components/useLayoutContext';
import { isScrollTimelineSupported } from '../utils/ScrollTimeline/isScrollTimelineSupported';
import { getTimelineFrames } from '../utils/ScrollTimeline/getTimelineFrames';
import { timelineTracks } from '../utils/ScrollTimeline/timelineTracks';

export function useKeyframeTimeline(
  element: HTMLElement | null | undefined,
  item: ItemAny,
  type: KeyframeType,
  sectionId: string
): boolean {
  const track = timelineTracks[type];
  const articleRectObserver = useContext(ArticleRectContext);
  const keyframesRepo = useContext(KeyframesContext);
  const registry = useInteractionsRegistry();
  const layoutId = useLayoutContext();
  const [isSupported, setIsSupported] = useState(false);

  useEffect(() => {
    setIsSupported(isScrollTimelineSupported());
  }, []);

  const keyframes = useMemo(() => {
    if (!layoutId || !track) return [];
    return keyframesRepo
      .getItemKeyframes(item.id)
      .filter(kf => kf.type === type && kf.layoutId === layoutId);
  }, [keyframesRepo, item.id, type, layoutId, track]);

  const hasStateForProperty = useMemo(() => {
    if (!track) return false;
    return Object.values(item.state ?? {}).some(params => params && track.stateKey in params);
  }, [item.state, track]);

  const needsMeasuredGeometry = item.type === ArticleItemType.RichText
    && (type === KeyframeType.Scale || type === KeyframeType.Rotation)
    && (registry?.isItemScrollBasedTrigger(item.id) ?? false);

  const isActive = !!track
    && !!element
    && !!articleRectObserver
    && isSupported
    && keyframes.length > 1
    && !hasStateForProperty
    && !needsMeasuredGeometry;

  useEffect(() => {
    if (!isActive || !track || !element || !articleRectObserver) return;
    let animation: Animation | undefined;
    const points = keyframes.map(({ position, value }) => ({
      position,
      value: track.read(value as unknown as Record<string, number>)
    }));
    const build = () => {
      const frames = getTimelineFrames(points, articleRectObserver.getSectionTop(sectionId), articleRectObserver.width);
      if (!frames) return;
      animation?.cancel();
      animation = element.animate(
        frames.values.map(({ offset, value }) => ({ offset, ...track.css(value) })),
        {
          timeline: new ScrollTimeline({ source: document.documentElement, axis: 'block' }),
          fill: 'both',
          rangeStart: `${frames.rangeStart}px`,
          rangeEnd: `${frames.rangeEnd}px`
        }
      );
    };
    build();
    const unsubscribe = articleRectObserver.on('resize', build);
    return () => {
      unsubscribe();
      animation?.cancel();
    };
  }, [isActive, track, element, articleRectObserver, keyframes, sectionId]);

  return isActive;
}
