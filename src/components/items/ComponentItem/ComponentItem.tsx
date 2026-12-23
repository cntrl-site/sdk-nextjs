import JSXStyle from 'styled-jsx/style';
import { ItemProps } from '../Item';
import { ComponentItem as TComponentItem, getLayoutStyles } from '@cntrl-site/sdk';
import { FC, useState } from 'react';
import { useCntrlContext } from '../../../provider/useCntrlContext';
import { useComponentItem } from './useComponentItem';
import { useItemAngle } from '../useItemAngle';
import { useRegisterResize } from '../../../common/useRegisterResize';
import { getStyleFromItemStateAndParams } from '../../../utils/getStyleFromItemStateAndParams';
import { useLayoutContext } from '../../useLayoutContext';
import { useItemGeometry } from '../../../ItemGeometry/useItemGeometry';
import { LinkWrapper } from '../LinkWrapper';
import { mergeComponentSettings } from '../../../utils/mergeComponentSettings';
import { pendingElementProps, useComponentElement } from '../../../common/useComponentElement';

export const ComponentItem: FC<ItemProps<TComponentItem>> = ({ item, sectionId, onResize, interactionCtrl }) => {
  const sdk = useCntrlContext();
  const { layouts } = sdk;
  const layout = useLayoutContext();
  const fallbackLayout = layouts[0]?.id;
  const effectiveLayout = layout ?? fallbackLayout;
  const layoutValues: Record<string, any>[] = [item.area, item.layoutParams];
  const { Element, isPending, isFailed } = useComponentElement(item.commonParams.componentId);
  const keepsServerMarkup = isPending || isFailed;
  const [ref, setRef] = useState<HTMLDivElement | null>(null);
  const itemAngle = useItemAngle(item, sectionId, ref);
  const { opacity: itemOpacity, blur: itemBlur } = useComponentItem(item, sectionId, keepsServerMarkup ? null : ref);
  useRegisterResize(ref, onResize);
  useItemGeometry(item.id, ref);
  const stateParams = interactionCtrl?.getState<number>(['opacity', 'angle', 'blur']);
  const angle = getStyleFromItemStateAndParams(stateParams?.styles?.angle, itemAngle);
  const opacity = getStyleFromItemStateAndParams(stateParams?.styles?.opacity, itemOpacity);
  const blur = getStyleFromItemStateAndParams(stateParams?.styles?.blur, itemBlur);
  const layoutParameters = effectiveLayout ? item.layoutParams[effectiveLayout]?.parameters : undefined;
  const commonParameters = item.commonParams.parameters;
  const parameters = layoutParameters ? {
    ...layoutParameters,
    settings: mergeComponentSettings(layoutParameters.settings, commonParameters?.settings)
  } : undefined;

  const hasLink = Boolean(item.link?.url);

  return (
    <LinkWrapper
      url={item.link?.url}
      target={item.link?.target}
      download={item.link?.download}
      // Let the component define its own hit area (e.g. rounded button),
      // so empty space around it does not activate the link.
      style={hasLink ? { pointerEvents: 'none' } : undefined}
    >
      <>
        <div
          key={keepsServerMarkup ? 'pending' : 'ready'}
          className={`custom-component-${item.id}`}
          ref={setRef}
          style={{
            // preventing layout shift while supporting SSG for proper SEO
            ...(opacity !== undefined
              ? { opacity: layout == null || isPending ? 0 : opacity }
              : layout == null || isPending ? { opacity: 0 } : {}),
            ...(angle !== undefined ? { transform: `rotate(${angle}deg)` } : {}),
            ...(blur !== undefined && blur !== 0 ? { filter: `blur(${blur * 100}vw)` } : {}),
            willChange: blur !== 0 && blur !== undefined ? 'transform' : 'unset',
            transition: stateParams?.transition ?? 'none'
          }}
          {...(keepsServerMarkup ? pendingElementProps : {})}
        >
          {keepsServerMarkup ? null : parameters && Element && (
            <Element
              metadata={{
                itemId: item.id,
                submitUrl: sdk.getSubmitUrl(commonParameters?.pluginConfigId)
              }}
              portalId="component-portal"
              content={item.commonParams.content}
              {...parameters}
              hasLink={hasLink}
            />
          )}
        </div>
        <JSXStyle id={item.id}>{`
        .custom-component-${item.id} {
          width: 100%;
          height: 100%;
          pointer-events: ${hasLink ? 'none' : 'auto'};
        }
        ${getLayoutStyles(layouts, layoutValues, ([area, layoutParams]) => {
        return (`
            .custom-component-${item.id} {
              transform: rotate(${area.angle}deg);
              opacity: ${layoutParams.opacity};
              ${layoutParams.blur !== 0 ? `filter: blur(${layoutParams.blur}vw);` : ''}
              ${layoutParams.blur !== 0 ? 'will-change: transform;' : ''}
            }
          `);
      })}`}
        </JSXStyle>
      </>
    </LinkWrapper>
  );
};
