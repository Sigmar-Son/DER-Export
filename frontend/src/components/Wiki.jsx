import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { BookOpen, Map, FileText, Loader2, ChevronRight, Plus, Edit, Trash2, Save, X, Pencil, Image as ImageIcon, ChevronLeft } from 'lucide-react';
import { toast } from '../hooks/use-toast';

const Wiki = ({ sessionData }) => {
  const [documents, setDocuments] = useState([]);
  const [topics, setTopics] = useState([]);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [articles, setArticles] = useState([]);
  const [selectedArticle, setSelectedArticle] = useState(null);
  
  // Image Gallery State
  const [galleryDoc, setGalleryDoc] = useState(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  
  const [loading, setLoading] = useState(true);
  
  // Edit States
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [newTopicName, setNewTopicName] = useState('');
  const [isCreatingTopic, setIsCreatingTopic] = useState(false);
  const [newArticleName, setNewArticleName] = useState('');
  const [isCreatingArticle, setIsCreatingArticle] = useState(false);
  
  // Upload & Rename
  const [renamingDocId, setRenamingDocId] = useState(null);
  const [docRenameTitle, setDocRenameTitle] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  const isDM = sessionData?.role === 'dm';

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (selectedTopic && !selectedTopic.isRulebook) {
      loadArticles(selectedTopic.id);
      setGalleryDoc(null);
      setSelectedArticle(null);
    } else if (selectedTopic && selectedTopic.isRulebook) {
      setGalleryDoc(selectedTopic);
      setCurrentImageIndex(0);
      setArticles([]);
      setSelectedArticle(null);
    }
  }, [selectedTopic]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      // Load Rulebooks (formerly PDF Documents, now Image Galleries)
      const docRes = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/documents`);
      const docs = await docRes.json();
      setDocuments(docs);

      // Load Topics
      const topicRes = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/topics`);
      const topicList = await topicRes.json();
      setTopics(topicList);

      // Select first item if available and nothing selected
      if (!selectedTopic) {
        if (docs.length > 0) {
          // Prefer "Reisen" rulebook if exists as default
          const reisen = docs.find(d => d.title.toLowerCase().includes('reisen'));
          setSelectedTopic(reisen ? { ...reisen, isRulebook: true } : { ...docs[0], isRulebook: true });
        } else if (topicList.length > 0) {
          setSelectedTopic(topicList[0]);
        }
      }

    } catch (error) {
      console.error('Failed to load wiki data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadArticles = async (topicId) => {
    try {
      const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/topics/${topicId}/articles`);
      const list = await res.json();
      setArticles(list);
      if (list.length > 0 && !selectedArticle) {
        setSelectedArticle(list[0]);
      }
    } catch (e) {
      console.error('Error loading articles:', e);
    }
  };

  // --- Topic Management ---

  const handleCreateTopic = async () => {
    if (!newTopicName.trim()) return;
    try {
      const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/topics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTopicName, order: topics.length })
      });
      if (res.ok) {
        const created = await res.json();
        setTopics([...topics, created]);
        setNewTopicName('');
        setIsCreatingTopic(false);
        toast({ title: "Thema erstellt", description: created.title });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteTopic = async (topicId, e) => {
    e.stopPropagation();
    if (!window.confirm("Thema und alle Artikel wirklich löschen?")) return;
    try {
      await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/topics/${topicId}`, { method: 'DELETE' });
      setTopics(topics.filter(t => t.id !== topicId));
      if (selectedTopic?.id === topicId) setSelectedTopic(null);
      toast({ title: "Gelöscht", description: "Thema entfernt" });
    } catch (e) {
      console.error(e);
    }
  };

  // --- Article Management ---

  const handleCreateArticle = async () => {
    if (!newArticleName.trim() || !selectedTopic) return;
    try {
      const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/articles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          title: newArticleName, 
          topic_id: selectedTopic.id,
          content: 'Neuer Artikel Inhalt...',
          order: articles.length 
        })
      });
      if (res.ok) {
        const created = await res.json();
        setArticles([...articles, created]);
        setSelectedArticle(created);
        setNewArticleName('');
        setIsCreatingArticle(false);
        setEditTitle(created.title);
        setEditContent(created.content);
        setIsEditing(true);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveArticle = async () => {
    if (!selectedArticle) return;
    try {
      const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/articles/${selectedArticle.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          title: editTitle, 
          content: editContent 
        })
      });
      if (res.ok) {
        const updated = await res.json();
        setArticles(articles.map(a => a.id === updated.id ? updated : a));
        setSelectedArticle(updated);
        setIsEditing(false);
        toast({ title: "Gespeichert", description: "Änderungen übernommen" });
      }
    } catch (e) {
      console.error(e);
      toast({ title: "Fehler", description: "Speichern fehlgeschlagen", variant: "destructive" });
    }
  };

  const handleDeleteArticle = async (articleId, e) => {
    e.stopPropagation();
    if (!window.confirm("Artikel wirklich löschen?")) return;
    try {
      await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/articles/${articleId}`, { method: 'DELETE' });
      const newArticles = articles.filter(a => a.id !== articleId);
      setArticles(newArticles);
      if (selectedArticle?.id === articleId) setSelectedArticle(newArticles.length > 0 ? newArticles[0] : null);
      toast({ title: "Gelöscht", description: "Artikel entfernt" });
    } catch (e) {
      console.error(e);
    }
  };

  // --- Rulebook (Image Gallery) Management ---

  // Compress image if larger than maxSize bytes using canvas
  const compressImage = (file, maxSize = 2 * 1024 * 1024) => {
    return new Promise((resolve) => {
      if (file.size <= maxSize) { resolve(file); return; }
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          // Scale down if very large
          let w = img.width, h = img.height;
          const maxDim = 3000;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          canvas.toBlob((blob) => {
            resolve(new File([blob], file.name, { type: 'image/jpeg' }));
          }, 'image/jpeg', 0.85);
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleUploadRulebook = async () => {
    if (!uploadTitle.trim() || !fileInputRef.current?.files?.length) {
        toast({ title: "Fehler", description: "Titel und Bilder erforderlich", variant: "destructive" });
        return;
    }

    setIsUploading(true);
    
    try {
        // Compress all files first
        const rawFiles = Array.from(fileInputRef.current.files);
        const files = await Promise.all(rawFiles.map(f => compressImage(f)));
        
        // Upload one file at a time to avoid proxy size limits
        let createdDoc = null;
        
        if (files.length === 1 || files.reduce((sum, f) => sum + f.size, 0) < 1.5 * 1024 * 1024) {
          // Small enough for single request
          const formData = new FormData();
          formData.append('title', uploadTitle);
          files.forEach(file => formData.append('files', file));
          const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/rulebooks`, {
            method: 'POST',
            body: formData
          });
          if (!res.ok) throw new Error((await res.json()).detail || 'Upload fehlgeschlagen');
          createdDoc = await res.json();
        } else {
          // Upload files individually, then combine
          for (let i = 0; i < files.length; i++) {
            const formData = new FormData();
            formData.append('title', i === 0 ? uploadTitle : `__append__${createdDoc?.id}`);
            formData.append('files', files[i]);
            const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/rulebooks`, {
              method: 'POST',
              body: formData
            });
            if (!res.ok) throw new Error((await res.json()).detail || `Upload Seite ${i+1} fehlgeschlagen`);
            const doc = await res.json();
            if (i === 0) {
              createdDoc = doc;
            } else {
              // Append pages to first doc
              const mergeRes = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/documents/${createdDoc.id}/pages`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sourceDocId: doc.id })
              });
              if (!mergeRes.ok) throw new Error('Seiten konnten nicht zusammengeführt werden');
            }
          }
        }
        
        if (createdDoc) {
          // Reload documents to get final state
          const docRes = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/documents`);
          const docs = await docRes.json();
          setDocuments(docs);
          setUploadTitle('');
          if (fileInputRef.current) fileInputRef.current.value = '';
          setIsUploadModalOpen(false);
          toast({ title: "Erfolg", description: `Regelwerk hochgeladen (${files.length} Seiten)` });
        }
    } catch (e) {
        console.error(e);
        toast({ title: "Fehler", description: e.message || "Netzwerkfehler", variant: "destructive" });
    } finally {
        setIsUploading(false);
    }
  };

  const handleRenameDoc = async (docId) => {
    if (!docRenameTitle.trim()) return;
    try {
      const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/documents/${docId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: docRenameTitle })
      });
      if (res.ok) {
        const updated = await res.json();
        setDocuments(documents.map(d => d.id === docId ? { ...d, title: updated.title } : d));
        if (selectedTopic?.id === docId) {
          setSelectedTopic({ ...selectedTopic, title: updated.title });
        }
        setRenamingDocId(null);
        toast({ title: "Umbenannt", description: "Titel aktualisiert" });
      }
    } catch (e) {
      console.error(e);
      toast({ title: "Fehler", description: "Umbenennen fehlgeschlagen", variant: "destructive" });
    }
  };

  const handleDeleteDoc = async (docId, e) => {
    e.stopPropagation();
    if (!window.confirm("Regelwerk und alle Bilder wirklich löschen?")) return;
    try {
      await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/documents/${docId}`, { method: 'DELETE' });
      setDocuments(documents.filter(d => d.id !== docId));
      if (selectedTopic?.id === docId) setSelectedTopic(null);
      toast({ title: "Gelöscht", description: "Regelwerk entfernt" });
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-2 text-amber-700">
          <Loader2 className="w-5 h-5 animate-spin" />
          Lade Wiki...
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex gap-4 h-[calc(100vh-140px)]">
      {/* Sidebar - Topics & Rulebooks */}
      <div className="w-64 flex-shrink-0 flex flex-col gap-4">
        <Card className="bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200 shadow-lg flex-1 overflow-hidden flex flex-col">
          <CardHeader className="py-3 px-4 bg-amber-100/50 border-b border-amber-200">
            <CardTitle className="text-amber-900 text-sm font-bold uppercase tracking-wider flex justify-between items-center">
              <span>Bibliothek</span>
              {isDM && (
                <button onClick={() => setIsCreatingTopic(!isCreatingTopic)} className="text-amber-700 hover:text-amber-900" title="Neues Thema">
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-2 flex-1 overflow-y-auto space-y-4">
            
            {/* Custom Topics */}
            <div className="space-y-1">
              {isCreatingTopic && (
                <div className="flex gap-1 mb-2 px-1">
                  <Input 
                    value={newTopicName} 
                    onChange={(e) => setNewTopicName(e.target.value)} 
                    placeholder="Thema..." 
                    className="h-7 text-xs"
                  />
                  <Button size="sm" onClick={handleCreateTopic} className="h-7 px-2 bg-green-600 hover:bg-green-700"><Save className="w-3 h-3" /></Button>
                </div>
              )}
              
              {topics.map((topic) => (
                <div key={topic.id} className="group relative">
                  <button
                    onClick={() => setSelectedTopic(topic)}
                    className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-between ${
                      selectedTopic?.id === topic.id && !selectedTopic?.isRulebook
                        ? 'bg-amber-200 text-amber-900 shadow-sm'
                        : 'text-amber-700 hover:bg-amber-100 hover:text-amber-900'
                    }`}
                  >
                    <span className="truncate">{topic.title}</span>
                    {selectedTopic?.id === topic.id && !selectedTopic?.isRulebook && <ChevronRight className="w-4 h-4 text-amber-600" />}
                  </button>
                  {isDM && (
                    <button 
                      onClick={(e) => handleDeleteTopic(topic.id, e)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600 p-1"
                      title="Thema löschen"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Divider */}
            <div className="h-px bg-amber-200 my-2" />

            {/* Rulebooks (Image Galleries) */}
            <div>
              <div className="flex justify-between items-center mb-2 px-2">
                <h4 className="text-xs font-bold text-amber-800/70 uppercase">Regelwerke (Bilder)</h4>
                {isDM && (
                    <button onClick={() => setIsUploadModalOpen(!isUploadModalOpen)} className="text-amber-700 hover:text-amber-900" title="Neues Regelwerk">
                        <Plus className="w-3 h-3" />
                    </button>
                )}
              </div>

              {/* Upload Modal (Inline) */}
              {isUploadModalOpen && (
                  <div className="bg-white p-2 rounded border border-amber-200 mb-2 shadow-sm">
                      <Input 
                          value={uploadTitle} 
                          onChange={(e) => setUploadTitle(e.target.value)} 
                          placeholder="Titel..." 
                          className="h-7 text-xs mb-2"
                      />
                      <input 
                          type="file" 
                          multiple 
                          accept="image/*"
                          ref={fileInputRef}
                          className="text-xs w-full mb-2 text-slate-500"
                      />
                      <div className="flex gap-2">
                          <Button size="sm" onClick={handleUploadRulebook} disabled={isUploading} className="h-7 text-xs bg-green-600 hover:bg-green-700 w-full">
                              {isUploading ? <Loader2 className="w-3 h-3 animate-spin" /> : "Upload"}
                          </Button>
                          <Button size="sm" onClick={() => setIsUploadModalOpen(false)} variant="ghost" className="h-7 px-2"><X className="w-3 h-3" /></Button>
                      </div>
                  </div>
              )}

              <div className="space-y-1">
                {documents.map((doc) => (
                  <div key={doc.id} className="group relative">
                    {renamingDocId === doc.id ? (
                      <div className="flex gap-1 px-1 mb-1">
                        <Input 
                          value={docRenameTitle} 
                          onChange={(e) => setDocRenameTitle(e.target.value)} 
                          className="h-7 text-xs"
                          autoFocus
                        />
                        <Button size="sm" onClick={() => handleRenameDoc(doc.id)} className="h-7 px-2 bg-green-600 hover:bg-green-700"><Save className="w-3 h-3" /></Button>
                        <Button size="sm" onClick={() => setRenamingDocId(null)} variant="ghost" className="h-7 px-2"><X className="w-3 h-3" /></Button>
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => setSelectedTopic({ ...doc, isRulebook: true })}
                          className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-between ${
                            selectedTopic?.id === doc.id && selectedTopic?.isRulebook
                              ? 'bg-amber-200 text-amber-900 shadow-sm'
                              : 'text-amber-700 hover:bg-amber-100 hover:text-amber-900'
                          }`}
                        >
                          <span className="truncate pr-4">{doc.title}</span>
                          <ImageIcon className="w-3 h-3 text-amber-500 flex-shrink-0 ml-2" />
                        </button>
                        {isDM && (
                          <div className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 flex gap-1 bg-amber-50/80 rounded">
                            <button 
                              onClick={(e) => { e.stopPropagation(); setRenamingDocId(doc.id); setDocRenameTitle(doc.title); }}
                              className="text-amber-500 hover:text-amber-700 p-1"
                              title="Umbenennen"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button 
                              onClick={(e) => handleDeleteDoc(doc.id, e)}
                              className="text-red-400 hover:text-red-600 p-1"
                              title="Löschen"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>

          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-w-0 h-full overflow-auto">
        {selectedTopic?.isRulebook ? (
          // Image Gallery Viewer — fixed A4 box, scrollable
          <div className="flex flex-col items-center">
            {/* Sticky Navigation Header */}
            <div className="sticky top-0 z-10 w-full max-w-[240mm] bg-zinc-900 border border-zinc-800 rounded-t-lg py-2 px-4 flex justify-between items-center">
              <div className="text-zinc-100 text-lg flex items-center gap-2 font-semibold">
                <BookOpen className="w-5 h-5 text-amber-500" />
                {selectedTopic.title}
                <span className="text-xs text-zinc-500 ml-2 font-normal">
                    (Seite {currentImageIndex + 1} von {selectedTopic.pages?.length || 0})
                </span>
              </div>
              <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setCurrentImageIndex(prev => Math.max(0, prev - 1))}
                    disabled={currentImageIndex === 0}
                    className="text-zinc-300 border-zinc-700 hover:bg-zinc-800"
                    data-testid="rulebook-prev-btn"
                  >
                      <ChevronLeft className="w-4 h-4 mr-1" /> Zurück
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setCurrentImageIndex(prev => Math.min((selectedTopic.pages?.length || 1) - 1, prev + 1))}
                    disabled={currentImageIndex >= (selectedTopic.pages?.length || 1) - 1}
                    className="text-zinc-300 border-zinc-700 hover:bg-zinc-800"
                    data-testid="rulebook-next-btn"
                  >
                      Weiter <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
              </div>
            </div>
            {/* A4-sized Content Box */}
            {selectedTopic.pages && selectedTopic.pages.length > 0 ? (
                <div
                  className="bg-white shadow-2xl border-x border-b border-zinc-800 rounded-b-lg"
                  style={{ width: '210mm' }}
                  data-testid="rulebook-a4-box"
                >
                    <img 
                        src={`${process.env.REACT_APP_BACKEND_URL}/api/wiki/images/${selectedTopic.pages[currentImageIndex]?.file_path}`} 
                        alt={`Seite ${currentImageIndex + 1}`}
                        className="block w-full"
                        style={{ minHeight: '297mm', objectFit: 'contain' }}
                        data-testid="rulebook-page-image"
                    />
                </div>
            ) : (
                <div className="text-zinc-500 flex flex-col items-center justify-center py-24" style={{ width: '210mm' }}>
                    <ImageIcon className="w-12 h-12 mb-2 opacity-20" />
                    <p>Keine Bilder in diesem Regelwerk.</p>
                </div>
            )}
            {/* Bottom spacer */}
            <div className="h-8 shrink-0" />
          </div>
        ) : selectedTopic ? (
          // Topic & Articles View
          <div className="flex h-full gap-4">
            {/* Article List (Inner Sidebar) */}
            <div className="w-60 flex-shrink-0 flex flex-col">
              <div className="bg-amber-100/50 rounded-t-lg border border-amber-200 border-b-0 p-3 flex justify-between items-center">
                <h3 className="font-bold text-amber-900 text-sm">Artikel</h3>
                {isDM && (
                  <button onClick={() => setIsCreatingArticle(!isCreatingArticle)} className="text-amber-700 hover:text-amber-900 bg-amber-200/50 rounded-full p-1">
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="bg-white/50 border border-amber-200 rounded-b-lg flex-1 overflow-y-auto p-2 space-y-1">
                {isCreatingArticle && (
                  <div className="flex gap-1 mb-2">
                    <Input 
                      value={newArticleName} 
                      onChange={(e) => setNewArticleName(e.target.value)} 
                      placeholder="Titel..." 
                      className="h-7 text-xs"
                    />
                    <Button size="sm" onClick={handleCreateArticle} className="h-7 px-2 bg-green-600 hover:bg-green-700"><Save className="w-3 h-3" /></Button>
                  </div>
                )}
                
                {articles.length === 0 && !isCreatingArticle && (
                  <div className="text-xs text-amber-600/60 text-center py-4 italic">Keine Artikel</div>
                )}

                {articles.map((article) => (
                  <div key={article.id} className="group relative">
                    <button
                      onClick={() => { setSelectedArticle(article); setIsEditing(false); }}
                      className={`w-full text-left px-3 py-2 rounded text-sm transition-colors ${
                        selectedArticle?.id === article.id
                          ? 'bg-amber-600 text-white font-semibold shadow-sm'
                          : 'text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      {article.title}
                    </button>
                    {isDM && (
                      <button 
                        onClick={(e) => handleDeleteArticle(article.id, e)}
                        className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600 p-1 bg-white/80 rounded"
                        title="Artikel löschen"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Article Content */}
            <div className="flex-1 bg-white rounded-lg border border-amber-200 shadow-sm flex flex-col overflow-hidden">
              {selectedArticle ? (
                <>
                  <div className="p-4 border-b border-amber-100 bg-amber-50/30 flex justify-between items-start">
                    {isEditing ? (
                      <Input 
                        value={editTitle} 
                        onChange={(e) => setEditTitle(e.target.value)} 
                        className="font-serif text-2xl font-bold text-amber-900 bg-white border-amber-300"
                      />
                    ) : (
                      <h2 className="font-serif text-2xl font-bold text-amber-900">{selectedArticle.title}</h2>
                    )}
                    
                    {isDM && (
                      <div className="flex gap-2">
                        {isEditing ? (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => setIsEditing(false)} className="text-gray-500"><X className="w-4 h-4" /></Button>
                            <Button size="sm" onClick={handleSaveArticle} className="bg-green-600 hover:bg-green-700 text-white"><Save className="w-4 h-4 mr-1" /> Speichern</Button>
                          </>
                        ) : (
                          <Button size="sm" variant="ghost" onClick={() => { setEditTitle(selectedArticle.title); setEditContent(selectedArticle.content); setIsEditing(true); }} className="text-amber-600 hover:text-amber-800 hover:bg-amber-100">
                            <Edit className="w-4 h-4 mr-1" /> Bearbeiten
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                  
                  <div className="flex-1 overflow-y-auto p-6">
                    {isEditing ? (
                      <Textarea 
                        value={editContent} 
                        onChange={(e) => setEditContent(e.target.value)} 
                        className="w-full h-full min-h-[400px] font-sans text-base bg-slate-50 border-amber-200 resize-none p-4 focus:ring-amber-400"
                        placeholder="Artikel Inhalt hier schreiben..."
                      />
                    ) : (
                      <div className="prose prose-amber max-w-none text-slate-800 whitespace-pre-wrap font-serif leading-relaxed">
                        {selectedArticle.content}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-center h-full text-amber-800/40">
                  <div className="text-center">
                    <BookOpen className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>Wähle einen Artikel oder erstelle einen neuen</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          // Empty State
          <div className="flex items-center justify-center h-full bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200 rounded-lg border shadow-inner">
            <div className="text-center text-amber-800/60 max-w-md p-6">
              <BookOpen className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <h3 className="text-xl font-bold mb-2">Wiki & Bibliothek</h3>
              <p>Wähle ein Thema aus der linken Leiste um Inhalte zu sehen.</p>
              {isDM && <p className="text-sm mt-4 text-amber-700">Als Spielleiter kannst du neue Themen und Artikel anlegen.</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Wiki;
