import React, { FC, useMemo } from 'react';
import HTMLReactParser from 'html-react-parser';
import { Article as TArticle, Project, Meta, KeyframeAny, FontVault, ProjectNavigation } from '@cntrl-site/sdk';
import { Article } from './Article';
import { KeyframesContext } from '../provider/KeyframesContext';
import { CNTRLHead } from './Head';
import { Keyframes } from '../provider/Keyframes';
import { ItemGeometryContext } from '../ItemGeometry/ItemGeometryContext';
import { ItemGeometryService } from '../ItemGeometry/ItemGeometryService';

export interface CustomComponentBundlesData {
  bundles: Record<string, string>;
  schemas: Record<string, Record<string, unknown>>;
}

export interface PageProps {
  article: TArticle;
  project: Project;
  meta: Meta;
  fontsVault: FontVault[];
  keyframes: KeyframeAny[];
  navigation?: ProjectNavigation | null;
  sectionData: Record<SectionName, any>;
  publicApiBase?: string;
  customComponentBundles?: CustomComponentBundlesData;
  siteUrl?: string;
}

export const Page: FC<PageProps> = ({ article, project, meta, keyframes, navigation, sectionData, siteUrl, fontsVault }) => {
  const afterBodyOpen = HTMLReactParser(project.html.afterBodyOpen);
  const beforeBodyClose = HTMLReactParser(project.html.beforeBodyClose);
  const keyframesRepo = useMemo(() => new Keyframes(keyframes), [keyframes]);
  const itemGeometryService = useMemo(() => new ItemGeometryService(), []);
  const currentPage = project.pages.find(p => p.articleId === article.id);
  return (
    <>
      <CNTRLHead project={project} meta={meta} slug={currentPage?.slug} bodyColor={currentPage?.bodyColor} siteUrl={siteUrl} fontsVault={fontsVault} />
      {afterBodyOpen}
      <ItemGeometryContext.Provider value={itemGeometryService}>
        <KeyframesContext.Provider value={keyframesRepo}>
          <Article article={article} sectionData={sectionData} navigation={navigation} pages={project.pages} />
        </KeyframesContext.Provider>
      </ItemGeometryContext.Provider>
      {beforeBodyClose}
    </>
  );
};

type SectionName = string;
