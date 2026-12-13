import { createContext, useCallback, useContext, useState } from 'react';
import {
  appendLetterToText,
  appendSpaceToText,
  removeLastCharacter,
  speakTextWithBrowser,
} from '../utils/textBuilderLogic.js';

const TextBuilderContext = createContext(null);

export function TextBuilderProvider({ children }) {
  const [text, setText] = useState('');
  const [speechStatus, setSpeechStatus] = useState('');

  const appendLetter = useCallback((letter) => {
    setText((prev) => appendLetterToText(prev, letter));
  }, []);

  const backspace = useCallback(() => {
    setText((prev) => removeLastCharacter(prev));
  }, []);

  const addSpace = useCallback(() => {
    setText((prev) => appendSpaceToText(prev));
  }, []);

  const clearText = useCallback(() => {
    setText('');
  }, []);

  const copyText = useCallback(async () => {
    if (!text) return false;
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }, [text]);

  const speakText = useCallback(
    (opts = {}) => {
      const res = speakTextWithBrowser(text, opts);
      setSpeechStatus(res.ok ? 'Speaking...' : res.reason);
      return res;
    },
    [text]
  );

  return (
    <TextBuilderContext.Provider
      value={{
        text,
        setText,
        speechStatus,
        appendLetter,
        backspace,
        addSpace,
        clearText,
        copyText,
        speakText,
      }}
    >
      {children}
    </TextBuilderContext.Provider>
  );
}

export function useTextBuilder() {
  const ctx = useContext(TextBuilderContext);
  if (!ctx) throw new Error('useTextBuilder must be used inside TextBuilderProvider');
  return ctx;
}
