
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { extractTextFromPdf } from './services/pdfService';
import { translateText } from './services/geminiService';

type Status = 'idle' | 'parsing' | 'translating' | 'success' | 'error';
type TranslationHistoryItem = {
  id: string;
  fileName: string;
  translatedText: string;
  timestamp: number;
};

// --- ICONS ---
const UploadIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l-3.75 3.75M12 9.75l3.75 3.75M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM21 21H3" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.25a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.5v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m.75 12l3 3m0 0l3-3m-3 3v-6m-1.5-9H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
  </svg>
);

const LoadingSpinner: React.FC = () => (
    <svg className="animate-spin h-8 w-8 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
);

const MenuIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
  </svg>
);

const DocumentIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2Z" />
  </svg>
);

// --- UI COMPONENTS ---
const FileUploader: React.FC<{ onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void; disabled: boolean }> = ({ onFileChange, disabled }) => {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragEnter = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };
  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };
  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && inputRef.current) {
      inputRef.current.files = e.dataTransfer.files;
      const event = new Event('change', { bubbles: true }) as unknown as React.ChangeEvent<HTMLInputElement>;
      Object.defineProperty(event, 'target', { writable: false, value: { files: e.dataTransfer.files } });
      onFileChange(event);
    }
  };

  return (
    <div className="text-center">
      <h1 className="text-3xl font-bold text-gray-800">AI PDF Translator</h1>
      <p className="mt-2 text-gray-600">PDF를 업로드하시면 AI가 내용을 추출하여 한국어로 번역해 드립니다.</p>
      <label
        htmlFor="pdf-upload"
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className={`mt-6 w-full h-64 border-2 border-dashed rounded-xl flex flex-col items-center justify-center cursor-pointer transition-colors duration-300 ${isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-gray-50 hover:bg-gray-100'}`}
      >
        <UploadIcon className="w-16 h-16 text-gray-400" />
        <span className="mt-4 font-medium text-gray-700">PDF 파일을 여기로 드래그 앤 드롭하세요</span>
        <span className="mt-1 text-sm text-gray-500">또는 클릭하여 파일 선택</span>
        <input id="pdf-upload" ref={inputRef} type="file" accept="application/pdf" className="hidden" onChange={onFileChange} disabled={disabled} />
      </label>
    </div>
  );
};

const LoadingView: React.FC<{ status: Status }> = ({ status }) => (
    <div className="flex flex-col items-center justify-center h-64 text-center">
        <LoadingSpinner />
        <p className="mt-4 text-lg font-semibold text-gray-700">
            {status === 'parsing' ? 'PDF 파일 분석 중...' : '텍스트 번역 중...'}
        </p>
        <p className="mt-1 text-sm text-gray-500">잠시만 기다려 주세요.</p>
    </div>
);

const TranslationView: React.FC<{ fileName: string; text: string; onReset: () => void }> = ({ fileName, text, onReset }) => (
    <div>
        <h2 className="text-2xl font-bold text-gray-800 mb-1">번역 결과</h2>
        <p className="text-sm text-gray-500 mb-4 truncate" title={fileName}>
          원본 파일: <span className="font-medium text-gray-600">{fileName}</span>
        </p>
        <div className="w-full h-96 p-6 border border-gray-300 rounded-lg bg-white overflow-y-auto">
            <p className="text-gray-900" style={{ whiteSpace: 'pre-wrap' }}>{text}</p>
        </div>
        <button
            onClick={onReset}
            className="mt-6 w-full bg-blue-600 text-white font-semibold py-3 px-4 rounded-lg hover:bg-blue-700 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
            다른 PDF 번역하기
        </button>
    </div>
);

const ErrorView: React.FC<{ message: string; onReset: () => void }> = ({ message, onReset }) => (
    <div className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
            <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
        </div>
        <h3 className="mt-4 text-xl font-semibold leading-6 text-gray-900">오류 발생</h3>
        <div className="mt-2">
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{message}</p>
        </div>
        <button
            onClick={onReset}
            className="mt-6 w-full bg-gray-600 text-white font-semibold py-3 px-4 rounded-lg hover:bg-gray-700 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
        >
            다시 시도하기
        </button>
    </div>
);

const SideMenu: React.FC<{
  history: TranslationHistoryItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  isOpen: boolean;
  onClose: () => void;
  onUpdateTitle: (id: string, newTitle: string) => void;
}> = ({ history, selectedId, onSelect, isOpen, onClose, onUpdateTitle }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  const handleDoubleClick = (id: string, currentTitle: string) => {
    setEditingId(id);
    setEditText(currentTitle);
  };

  const handleSave = () => {
    if (editingId && editText.trim()) {
      onUpdateTitle(editingId, editText.trim());
    }
    setEditingId(null);
    setEditText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      setEditingId(null);
      setEditText('');
    }
  };

  return (
    <>
      <aside className={`fixed top-0 left-0 z-40 w-72 h-screen bg-white border-r border-gray-200 transform transition-transform lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="h-full px-3 py-4 overflow-y-auto">
          <div className="flex items-center justify-between mb-4 px-2">
            <h2 className="text-xl font-bold text-gray-800">번역 기록</h2>
            <button onClick={onClose} className="lg:hidden text-gray-500 hover:text-gray-800" aria-label="Close menu">
                <svg className="w-6 h-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          {history.length === 0 ? (
            <div className="text-center text-sm text-gray-500 mt-8 px-2">
              <p>아직 번역 기록이 없습니다.</p>
              <p className="mt-2">PDF 파일을 업로드하면 여기에 저장됩니다.</p>
            </div>
          ) : (
            <ul className="space-y-1" aria-label="Translation history">
              {history.map(item => (
                <li key={item.id}>
                  {editingId === item.id ? (
                     <div className="flex items-center p-2 text-gray-900 rounded-lg bg-blue-100">
                        <DocumentIcon className="w-5 h-5 text-gray-500 flex-shrink-0" />
                        <input
                          ref={inputRef}
                          type="text"
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          onBlur={handleSave}
                          onKeyDown={handleKeyDown}
                          className="ml-3 w-full bg-white border border-blue-500 rounded px-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                          aria-label={`'${item.fileName}' 제목 수정`}
                        />
                      </div>
                  ) : (
                    <a
                      href="#"
                      onClick={(e) => { e.preventDefault(); onSelect(item.id); }}
                      onDoubleClick={() => handleDoubleClick(item.id, item.fileName)}
                      className={`flex items-center p-2 text-gray-900 rounded-lg transition-colors duration-200 ${selectedId === item.id ? 'bg-blue-100 font-semibold' : 'hover:bg-gray-100'}`}
                      aria-current={selectedId === item.id ? 'page' : undefined}
                      title={`"${item.fileName}" (더블 클릭하여 수정)`}
                    >
                      <DocumentIcon className="w-5 h-5 text-gray-500 flex-shrink-0" />
                      <span className="ml-3 truncate">{item.fileName}</span>
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
      {isOpen && <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={onClose}></div>}
    </>
  );
};


// --- APP COMPONENT ---
const App: React.FC = () => {
  const [status, setStatus] = useState<Status>('idle');
  const [currentTranslatedText, setCurrentTranslatedText] = useState<string>('');
  const [currentFileName, setCurrentFileName] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [fileInputKey, setFileInputKey] = useState<number>(Date.now());
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const [translationHistory, setTranslationHistory] = useState<TranslationHistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('translationHistory');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('translationHistory', JSON.stringify(translationHistory));
    } catch (error) {
      console.error("Failed to save history to localStorage:", error);
    }
  }, [translationHistory]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setStatus('parsing');
    setCurrentTranslatedText('');
    setCurrentFileName('');
    setErrorMessage('');
    setSelectedHistoryId(null);

    try {
      const extractedText = await extractTextFromPdf(file);
      if (!extractedText.trim()) {
        throw new Error("PDF에 번역할 텍스트가 없습니다.");
      }

      setStatus('translating');
      const translation = await translateText(extractedText);
      
      const newHistoryItem: TranslationHistoryItem = {
        id: `trans-${Date.now()}`,
        fileName: file.name,
        translatedText: translation,
        timestamp: Date.now(),
      };

      setTranslationHistory(prev => [newHistoryItem, ...prev].slice(0, 20));
      setCurrentFileName(file.name);
      setCurrentTranslatedText(translation);
      setSelectedHistoryId(newHistoryItem.id);
      setStatus('success');

    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || '예상치 못한 오류가 발생했습니다. 다시 시도해 주세요.');
      setStatus('error');
    }
  };
  
  const handleReset = useCallback(() => {
    setStatus('idle');
    setCurrentTranslatedText('');
    setCurrentFileName('');
    setErrorMessage('');
    setSelectedHistoryId(null);
    setFileInputKey(Date.now());
  }, []);

  const handleSelectHistory = useCallback((id: string) => {
    const item = translationHistory.find(h => h.id === id);
    if (item) {
      setStatus('success');
      setCurrentFileName(item.fileName);
      setCurrentTranslatedText(item.translatedText);
      setSelectedHistoryId(item.id);
      setIsMenuOpen(false);
    }
  }, [translationHistory]);
  
  const handleUpdateTitle = useCallback((id: string, newTitle: string) => {
    setTranslationHistory(prev =>
      prev.map(item =>
        item.id === id ? { ...item, fileName: newTitle } : item
      )
    );
    if (selectedHistoryId === id) {
      setCurrentFileName(newTitle);
    }
  }, [selectedHistoryId]);

  const renderContent = () => {
    switch (status) {
      case 'parsing':
      case 'translating':
        return <LoadingView status={status} />;
      case 'success':
        return <TranslationView fileName={currentFileName} text={currentTranslatedText} onReset={handleReset} />;
      case 'error':
        return <ErrorView message={errorMessage} onReset={handleReset} />;
      case 'idle':
      default:
        return <FileUploader key={fileInputKey} onFileChange={handleFileChange} disabled={status !== 'idle'} />;
    }
  };

  return (
    <div className="h-screen w-full flex bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100">
      <SideMenu
        history={translationHistory}
        selectedId={selectedHistoryId}
        onSelect={handleSelectHistory}
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        onUpdateTitle={handleUpdateTitle}
      />
      <div className="flex-1 flex flex-col lg:ml-72 min-w-0">
        <header className="p-4 lg:hidden">
          <button onClick={() => setIsMenuOpen(true)} className="text-gray-600 hover:text-gray-900" aria-label="Open menu">
            <MenuIcon className="h-6 w-6" />
          </button>
        </header>
        <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
            <div className="max-w-3xl w-full bg-white/70 backdrop-blur-xl rounded-2xl shadow-lg p-6 sm:p-10 border border-gray-200">
                {renderContent()}
            </div>
        </main>
      </div>
    </div>
  );
};

export default App;
