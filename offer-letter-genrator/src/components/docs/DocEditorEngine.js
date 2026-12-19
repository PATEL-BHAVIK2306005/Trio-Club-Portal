/**
 * DocEditorEngine Adapter Interface
 * Abstracts TipTap (default) and ONLYOFFICE Document Server behind a single contract.
 */

export const DOC_ENGINE_TYPES = {
  TIPTAP: 'tiptap',
  ONLYOFFICE: 'onlyoffice'
};

export function getActiveDocEngine() {
  const envEngine = (
    process.env.REACT_APP_DOC_ENGINE ||
    process.env.VITE_DOC_ENGINE ||
    DOC_ENGINE_TYPES.TIPTAP
  ).toLowerCase();

  return envEngine === DOC_ENGINE_TYPES.ONLYOFFICE
    ? DOC_ENGINE_TYPES.ONLYOFFICE
    : DOC_ENGINE_TYPES.TIPTAP;
}

export function createDocEngineAdapter(type = getActiveDocEngine()) {
  return {
    type,
    supportsTrackChanges: true,
    supportsComments: true,
    supportsMergeFields: true,
    isExternalServer: type === DOC_ENGINE_TYPES.ONLYOFFICE
  };
}
