import * as CustomExtractors from './custom/index';
import mergeSupportedDomains from '@/utils/merge-supported-domains';

export default Object.keys(CustomExtractors).reduce((acc, key) => {
  const extractor = CustomExtractors[key];
  return {
    ...acc,
    ...mergeSupportedDomains(extractor),
  };
}, {});
