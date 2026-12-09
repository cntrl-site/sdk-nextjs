import JSXStyle from 'styled-jsx/style';
import { StructuredBlock, StructuredBlockType, getLayoutStyles } from '@cntrl-site/sdk';
import { FC, useState } from 'react';
import { useCntrlContext } from '../../../provider/useCntrlContext';
import { useLayoutContext } from '../../useLayoutContext';
import { useItemGeometry } from '../../../ItemGeometry/useItemGeometry';
import { mergeComponentSettings } from '../../../utils/mergeComponentSettings';
import { pendingElementProps, useComponentElement } from '../../../common/useComponentElement';
import { LinkWrapper } from '../../items/LinkWrapper';

interface Props {
  block: StructuredBlock<StructuredBlockType.Component>;
}

export const StructuredComponent: FC<Props> = ({ block }) => {
  const sdk = useCntrlContext();
  const { layouts } = sdk;
  const layout = useLayoutContext();
  const fallbackLayout = layouts[0]?.id;
  const effectiveLayout = layout ?? fallbackLayout;
  const layoutValues: Record<string, any>[] = [block.layoutParams];
  const { Element, isPending, isFailed } = useComponentElement(block.commonParams.componentId);
  const keepsServerMarkup = isPending || isFailed;
  const [ref, setRef] = useState<HTMLDivElement | null>(null);
  useItemGeometry(block.id, ref);
  const layoutParameters = effectiveLayout ? block.layoutParams[effectiveLayout]?.parameters : undefined;
  const commonParameters = block.commonParams.parameters;
  const parameters = layoutParameters ? {
    ...layoutParameters,
    settings: mergeComponentSettings(layoutParameters.settings, commonParameters?.settings)
  } : undefined;
  const hasLink = Boolean(block.link?.url);

  return (
    <LinkWrapper
      url={block.link?.url}
      target={block.link?.target}
      download={block.link?.download}
      // the component's own hit area takes the click, as on a component item
      style={hasLink ? { pointerEvents: 'none' } : undefined}
    >
      <div
        key={keepsServerMarkup ? 'pending' : 'ready'}
        className={`custom-component-${block.id}`}
        ref={setRef}
        // preventing layout shift while supporting SSG for proper SEO
        style={{ opacity: layout == null || isPending ? 0 : undefined }}
        {...(keepsServerMarkup ? pendingElementProps : {})}
      >
        {keepsServerMarkup ? null : parameters && Element && (
          <Element
            metadata={{
              itemId: block.id,
              submitUrl: sdk.getSubmitUrl(commonParameters?.pluginConfigId)
            }}
            portalId="component-portal"
            content={block.commonParams.content}
            {...parameters}
            hasLink={hasLink}
          />
        )}
      </div>
      <JSXStyle id={block.id}>{`
      .custom-component-${block.id} {
        width: 100%;
        height: 100%;
        pointer-events: ${hasLink ? 'none' : 'auto'};
      }
      ${getLayoutStyles(layouts, layoutValues, ([layoutParams]) => {
      return (`
          .custom-component-${block.id} {
            opacity: ${layoutParams.opacity};
            ${layoutParams.blur !== 0 ? `filter: blur(${layoutParams.blur}vw);` : ''}
            ${layoutParams.blur !== 0 ? 'will-change: transform;' : ''}
          }
        `);
    })}`}
      </JSXStyle>
    </LinkWrapper>
  );
};
