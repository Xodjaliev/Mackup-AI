import React, { useState, useRef, useEffect } from 'react';
import { Header } from './components/Header.tsx';
import { Button } from './components/Button.tsx';
import { AppMode, GeneratedImage, ImageSize } from './types.ts';
import * as geminiService from './services/geminiService.ts';

// Icons
const UploadIcon = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>;
const MagicIcon = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>;
const ProIcon = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>;
const DownloadIcon = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>;

const PRODUCTS = [
  { id: 'mug', name: 'Ceramic Mug', prompt: 'white ceramic coffee mug on a wooden table' },
  { id: 'tshirt', name: 'T-Shirt', prompt: 'white cotton t-shirt lying flat on a neutral background' },
  { id: 'tote', name: 'Tote Bag', prompt: 'canvas tote bag hanging on a hook' },
  { id: 'hoodie', name: 'Hoodie', prompt: 'folded grey hoodie' },
];

export default function App() {
  // State
  const [mode, setMode] = useState<AppMode>(AppMode.MOCKUP);
  const [logo, setLogo] = useState<string | null>(null);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(PRODUCTS[0]);
  const [selectedSize, setSelectedSize] = useState<ImageSize>(ImageSize.SIZE_1K);
  const [history, setHistory] = useState<GeneratedImage[]>([]);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handlers
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setLogo(event.target?.result as string);
        setError(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const addToHistory = (url: string, usedPrompt: string) => {
    setHistory(prev => [{
      id: Date.now().toString(),
      url,
      prompt: usedPrompt,
      timestamp: Date.now(),
      mode
    }, ...prev]);
  };

  const handleGenerateMockup = async () => {
    if (!logo) {
      setError("Please upload a logo first.");
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const productPrompt = prompt.trim() ? prompt : selectedProduct.prompt;
      const result = await geminiService.generateMockupWithLogo(logo, productPrompt);
      setGeneratedImage(result);
      addToHistory(result, `Mockup: ${selectedProduct.name} - ${productPrompt}`);
    } catch (err) {
      setError("Failed to generate mockup. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditImage = async () => {
    if (!generatedImage) {
      setError("No image to edit. Generate one first.");
      return;
    }
    if (!prompt.trim()) {
      setError("Please enter an instruction for editing.");
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const result = await geminiService.editImage(generatedImage, prompt);
      setGeneratedImage(result);
      addToHistory(result, `Edit: ${prompt}`);
      setPrompt(''); // Clear prompt after success
    } catch (err) {
      setError("Failed to edit image.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleProGenerate = async () => {
    if (!prompt.trim()) {
      setError("Please enter a prompt.");
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const result = await geminiService.generateHighQualityImage(prompt, selectedSize);
      setGeneratedImage(result);
      addToHistory(result, `Pro Gen (${selectedSize}): ${prompt}`);
    } catch (err) {
      setError("Failed to generate image.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = () => {
    if (generatedImage) {
      const link = document.createElement('a');
      link.href = generatedImage;
      link.download = `mockup-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleHistorySelect = (img: GeneratedImage) => {
    setGeneratedImage(img.url);
    // Switch mode if necessary to enable editing of history items
    if (mode === AppMode.GENERATOR) setMode(AppMode.EDITOR); 
  };

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col font-sans">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 lg:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Sidebar: Controls */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-6">
          
          {/* Navigation Tabs */}
          <div className="bg-gray-900 rounded-xl p-1.5 flex gap-1 border border-gray-800">
            <button 
              onClick={() => { setMode(AppMode.MOCKUP); setError(null); }}
              className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${mode === AppMode.MOCKUP ? 'bg-indigo-600 text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
            >
              <UploadIcon /> Mockup
            </button>
            <button 
              onClick={() => { setMode(AppMode.EDITOR); setError(null); }}
              className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${mode === AppMode.EDITOR ? 'bg-indigo-600 text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
            >
              <MagicIcon /> Edit
            </button>
            <button 
              onClick={() => { setMode(AppMode.GENERATOR); setError(null); }}
              className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${mode === AppMode.GENERATOR ? 'bg-indigo-600 text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
            >
              <ProIcon /> Pro
            </button>
          </div>

          {/* Contextual Controls */}
          <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800 shadow-xl space-y-6">
            
            {mode === AppMode.MOCKUP && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">1. Upload Logo</label>
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${logo ? 'border-green-500 bg-green-900/10' : 'border-gray-700 hover:border-indigo-500 hover:bg-gray-800'}`}
                  >
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleLogoUpload} 
                      className="hidden" 
                      accept="image/*"
                    />
                    {logo ? (
                      <div className="relative group">
                         <img src={logo} alt="Logo" className="h-20 mx-auto object-contain" />
                         <p className="text-xs text-green-400 mt-2">Logo Uploaded</p>
                      </div>
                    ) : (
                      <>
                        <UploadIcon /> 
                        <p className="mt-2 text-sm text-gray-400">Click to upload PNG/JPG</p>
                      </>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">2. Select Product</label>
                  <div className="grid grid-cols-2 gap-2">
                    {PRODUCTS.map(p => (
                      <button
                        key={p.id}
                        onClick={() => setSelectedProduct(p)}
                        className={`p-3 rounded-lg text-sm text-left transition-all border ${selectedProduct.id === p.id ? 'border-indigo-500 bg-indigo-500/10 text-white' : 'border-gray-700 bg-gray-800 text-gray-400 hover:border-gray-600'}`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">3. Customize (Optional)</label>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="E.g., A vintage style mug on a rustic wooden table in morning sunlight..."
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm text-white placeholder-gray-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none h-24"
                  />
                </div>

                <Button onClick={handleGenerateMockup} disabled={!logo} isLoading={isLoading} className="w-full">
                  Generate Mockup
                </Button>
              </>
            )}

            {mode === AppMode.EDITOR && (
              <>
                <div className="p-4 bg-indigo-900/20 border border-indigo-500/30 rounded-lg">
                  <p className="text-xs text-indigo-200">
                    Use Gemini 2.5 Flash to edit the current image. Describe what you want to change.
                  </p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Instruction</label>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="E.g., Add a retro filter, make the background dark, add steam to the mug..."
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm text-white placeholder-gray-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none h-32"
                  />
                </div>

                <Button onClick={handleEditImage} disabled={!generatedImage} isLoading={isLoading} className="w-full">
                  Apply Edit
                </Button>
              </>
            )}

            {mode === AppMode.GENERATOR && (
              <>
                <div className="p-4 bg-purple-900/20 border border-purple-500/30 rounded-lg">
                  <p className="text-xs text-purple-200">
                    Power of Gemini 3 Pro (Nano Banana Pro). Create high-fidelity assets from scratch.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Image Size</label>
                  <div className="flex bg-gray-800 p-1 rounded-lg">
                    {[ImageSize.SIZE_1K, ImageSize.SIZE_2K, ImageSize.SIZE_4K].map((size) => (
                      <button
                        key={size}
                        onClick={() => setSelectedSize(size)}
                        className={`flex-1 py-1 text-xs font-medium rounded-md transition-all ${selectedSize === size ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white'}`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Prompt</label>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe the image you want to generate in detail..."
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm text-white placeholder-gray-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none h-32"
                  />
                </div>

                <Button onClick={handleProGenerate} isLoading={isLoading} className="w-full" variant="primary">
                  Generate Asset
                </Button>
              </>
            )}

            {error && (
              <div className="p-3 bg-red-900/50 border border-red-500/50 rounded-lg text-sm text-red-200">
                {error}
              </div>
            )}
          </div>

          {/* History */}
          <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800 shadow-xl overflow-hidden">
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">History</h3>
            <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
              {history.map((item) => (
                <div 
                  key={item.id} 
                  onClick={() => handleHistorySelect(item)}
                  className="aspect-square rounded-lg overflow-hidden cursor-pointer border border-gray-700 hover:border-indigo-500 transition-colors relative group"
                >
                  <img src={item.url} alt="history" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="text-xs text-white bg-black/70 px-1 rounded">{item.mode === AppMode.GENERATOR ? 'Pro' : 'Edit'}</span>
                  </div>
                </div>
              ))}
              {history.length === 0 && (
                <p className="col-span-3 text-center text-xs text-gray-600 py-4">No history yet.</p>
              )}
            </div>
          </div>

        </div>

        {/* Main Stage: Image Viewer */}
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-6">
          <div className="bg-gray-900 rounded-2xl border border-gray-800 shadow-2xl p-2 relative h-[600px] flex items-center justify-center overflow-hidden group">
            {/* Pattern Background */}
            <div className="absolute inset-0 opacity-10" 
                 style={{ backgroundImage: 'radial-gradient(#4f46e5 1px, transparent 1px)', backgroundSize: '24px 24px' }}>
            </div>
            
            {generatedImage ? (
              <div className="relative w-full h-full flex items-center justify-center">
                <img 
                  src={generatedImage} 
                  alt="Generated content" 
                  className="max-w-full max-h-full object-contain shadow-2xl rounded-lg"
                />
                
                {/* Overlay Controls */}
                <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button variant="secondary" onClick={handleDownload} className="!p-2">
                    <DownloadIcon />
                  </Button>
                </div>

                <div className="absolute bottom-4 left-4 right-4 bg-black/70 backdrop-blur-sm p-4 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity text-white text-sm">
                  <p className="font-semibold text-gray-300 text-xs uppercase mb-1">Current Image Source</p>
                  <p className="line-clamp-2">{prompt || "Generated Mockup"}</p>
                </div>
              </div>
            ) : (
              <div className="text-center p-8 max-w-md">
                <div className="w-24 h-24 bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-6">
                  <svg className="w-10 h-10 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Ready to Create</h3>
                <p className="text-gray-400">
                  Select a mode from the left to start. Upload a logo for mockups, or use Pro mode to generate 4K assets.
                </p>
              </div>
            )}

            {isLoading && (
               <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center z-20">
                 <div className="relative">
                   <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                   <div className="absolute inset-0 flex items-center justify-center">
                     <div className="w-8 h-8 bg-indigo-600 rounded-full animate-pulse"></div>
                   </div>
                 </div>
                 <p className="mt-4 text-indigo-200 font-medium animate-pulse">Generating Magic...</p>
                 <p className="text-xs text-indigo-400 mt-2">Powered by {mode === AppMode.GENERATOR ? 'Gemini 3 Pro' : 'Gemini 2.5 Flash'}</p>
               </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}