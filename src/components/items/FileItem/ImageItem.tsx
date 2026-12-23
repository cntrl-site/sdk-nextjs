import { FC, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import JSXStyle from 'styled-jsx/style';
import { FillLayer, getLayoutStyles, ImageItem as TImageItem, KeyframeType } from '@cntrl-site/sdk';
import { ItemProps } from '../Item';
import { LinkWrapper } from '../LinkWrapper';
import { useFileItem } from './useFileItem';
import { useItemAngle } from '../useItemAngle';
import { useCntrlContext } from '../../../provider/useCntrlContext';
import { useRegisterResize } from '../../../common/useRegisterResize';
import { useImageFx } from '../../../utils/effects/useImageFx';
import { useElementRect } from '../../../utils/useElementRect';
import { useLayoutContext } from '../../useLayoutContext';
import { getStyleFromItemStateAndParams } from '../../../utils/getStyleFromItemStateAndParams';
import { useItemFXData } from '../../../common/useItemFXData';
import { getFill } from '../../../utils/getFill';
import { useItemGeometry } from '../../../ItemGeometry/useItemGeometry';
import { getSvgFill, isSvgUrl } from '../../../utils/getSvgFill/getSvgFill';
import { KeyframesContext } from '../../../provider/KeyframesContext';

export const ImageItem: FC<ItemProps<TImageItem>> = ({ item, sectionId, onResize, interactionCtrl, onVisibilityChange }) => {
  const reactId = useId();
  const id = `${reactId}-image-${item.id}`;
  const { layouts } = useCntrlContext();
  const layoutId = useLayoutContext();
  const keyframesRepo = useContext(KeyframesContext);
  const [wrapperRef, setWrapperRef] = useState<HTMLDivElement | null>(null);
  const {
    radius: itemRadius,
    strokeWidth: itemStrokeWidth,
    opacity: itemOpacity,
    strokeFill: itemStrokeFill,
    blur: itemBlur,
    fill: itemFill
  } = useFileItem(item, sectionId, wrapperRef);
  const itemAngle = useItemAngle(item, sectionId, wrapperRef);
  useRegisterResize(wrapperRef, onResize);
  useItemGeometry(item.id, wrapperRef);
  const { url, hasGLEffect, altText } = item.commonParams;
  const fxCanvas = useRef<HTMLCanvasElement | null>(null);
  const isInitialRef = useRef(true);
  const layoutValues: Record<string, any>[] = [item.area, item.layoutParams];
  const { controlsValues, fragmentShader, texturesUrls } = useItemFXData(item, sectionId);
  const area = layoutId ? item.area[layoutId] : null;
  const exemplary = layouts?.find(l => l.id === layoutId)?.exemplary;
  const width = area && exemplary ? area.width * exemplary : 0;
  const height = area && exemplary ? area.height * exemplary : 0;
  const wrapperStateParams = interactionCtrl?.getState<number>(['angle', 'opacity', 'blur']);
  const imgStateParams = interactionCtrl?.getState<any>(['strokeWidth', 'radius', 'strokeFill', 'fill']);
  useEffect(() => {
    isInitialRef.current = false;
  }, []);
  const isFXAllowed = useImageFx(
    fxCanvas.current,
    !!(hasGLEffect && !isInitialRef.current),
    {
      imageUrl: url,
      fragmentShader,
      controlsValues,
      texturesUrls
    },
    width,
    height
  );
  const rect = useElementRect(wrapperRef);
  const rectWidth = Math.floor(rect?.width ?? 0);
  const rectHeight = Math.floor(rect?.height ?? 0);
  const radius = getStyleFromItemStateAndParams(imgStateParams?.styles?.radius, itemRadius);
  const strokeWidth = getStyleFromItemStateAndParams(imgStateParams?.styles?.strokeWidth, itemStrokeWidth);
  const strokeFill = getStyleFromItemStateAndParams(imgStateParams?.styles?.strokeFill?.[0], itemStrokeFill?.[0]) ?? itemStrokeFill?.[0];
  const angle = getStyleFromItemStateAndParams(wrapperStateParams?.styles?.angle, itemAngle);
  const opacity = getStyleFromItemStateAndParams(wrapperStateParams?.styles?.opacity, itemOpacity);
  const blur = getStyleFromItemStateAndParams(wrapperStateParams?.styles?.blur, itemBlur);

  const fill: FillLayer[] | undefined = getStyleFromItemStateAndParams(imgStateParams?.styles?.fill, itemFill);
  // decided from the item data alone, so the server and the browser render the same element
  const hasSvgFill = isSvgUrl(url) && (
    Object.values(item.layoutParams).some(params => params.fill && params.fill.length > 0)
    || Object.values(item.state).some(params => params.fill !== undefined)
    || keyframesRepo.getItemKeyframes(item.id).some(kf => kf.type === KeyframeType.Fill)
  );
  const svgFill = fill ? getSvgFill(fill, url) : undefined;

  const stroke = strokeFill
    ? getFill(strokeFill) ?? 'transparent'
    : 'transparent';
  const inlineStyles = {
    ...(radius !== undefined ? { borderRadius: `${radius * 100}vw` } : {}),
    ...(strokeWidth !== undefined ? {
      borderColor: stroke,
      borderWidth: `${strokeWidth * 100}vw`,
      borderRadius: radius !== undefined ? `${radius * 100}vw` : 'inherit',
      borderStyle: 'solid',
    } : {}),
    transition: imgStateParams?.transition ?? 'none'
  };
  const isInteractive = opacity !== 0;
  useEffect(() => {
    onVisibilityChange?.(isInteractive);
  }, [isInteractive, onVisibilityChange]);
  return (
    <LinkWrapper url={item.link?.url} target={item.link?.target} download={item.link?.download}>
      <>
        <div
          className={`image-wrapper-${item.id}`}
          ref={setWrapperRef}
          style={{
            ...(opacity !== undefined ? { opacity } : {}),
            ...(angle !== undefined ? { transform: `rotate(${angle}deg)` } : {}),
            ...(blur !== undefined ? { filter: `blur(${blur * 100}vw)` } : {}),
            willChange: blur !== 0 && blur !== undefined ? 'transform' : 'unset',
            transition: wrapperStateParams?.transition ?? 'none'
          }}
        >
          {hasGLEffect && isFXAllowed
            ? (
                <canvas
                  style={inlineStyles}
                  ref={fxCanvas}
                  className={`img-canvas image-${item.id}`}
                  width={rectWidth}
                  height={rectHeight}
                  role="img"
                  aria-label={altText}
                />
              )
            : hasSvgFill
              ? (
                  <div
                    role="img"
                    aria-label={altText}
                    className={`image image-${item.id}`}
                    style={inlineStyles}
                  >
                    <div
                      className={`image-svg-fill image-svg-fill-${item.id}`}
                      style={{
                        ...(svgFill ? { background: svgFill.background, WebkitMask: svgFill.mask, mask: svgFill.mask } : {}),
                        transition: imgStateParams?.transition ?? 'none'
                      }}
                    />
                  </div>
                )
              : (
                  <img
                    alt={altText}
                    className={`image image-${item.id}`}
                    style={inlineStyles}
                    src={item.commonParams.url}
                  />
                )}
        </div>
        <JSXStyle id={id}>{`
        .image-wrapper-${item.id} {
          position: absolute;
          width: 100%;
          height: 100%;
          box-sizing: border-box;
          display: flex;
        }
        .image {
          width: 100%;
          height: 100%;
          opacity: 1;
          object-fit: cover;
          pointer-events: none;
          border-style: solid;
          overflow: hidden;
          box-sizing: border-box;
        }
        .image-svg-fill {
          width: 100%;
          height: 100%;
        }
        .img-canvas {
          border: solid;
          width: 100%;
          height: 100%;
          pointer-events: none;
          border-width: 0;
          box-sizing: border-box;
        }
        ${getLayoutStyles(layouts, layoutValues, ([area, layoutParams]) => {
      return (`
            .image-wrapper-${item.id} {
              opacity: ${layoutParams.opacity};
              transform: rotate(${area.angle}deg);
              filter: ${layoutParams.blur !== 0 ? `blur(${layoutParams.blur * 100}vw)` : 'unset'};
              ${layoutParams.blur !== 0 ? 'will-change: transform;' : ''}
            }
            .image-${item.id} {
              border: solid;
              border-color: ${stroke};
              border-radius: ${layoutParams.radius * 100}vw;
              border-width: ${layoutParams.strokeWidth * 100}vw;
            }
            ${hasSvgFill ? getSvgFillCss(item.id, getSvgFill(layoutParams.fill ?? [], url)) : ''}
          `);
    })}
      `}</JSXStyle>
      </>
    </LinkWrapper>
  );
};

function getSvgFillCss(itemId: string, { background, mask }: { background: string; mask: string }) {
  return `
    .image-svg-fill-${itemId} {
      background: ${background};
      -webkit-mask: ${mask};
      mask: ${mask};
    }
  `;
}
