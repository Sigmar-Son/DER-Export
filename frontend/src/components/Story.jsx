import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { 
  BookOpen, 
  Plus, 
  Edit, 
  Trash2, 
  Save, 
  X, 
  ChevronLeft, 
  ChevronRight,
  FileText,
  Loader2 
} from 'lucide-react';
import { toast } from '../hooks/use-toast';

const Story = ({ sessionData, onTabSave }) => {
  const [story, setStory] = useState(null);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editingPageId, setEditingPageId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [saving, setSaving] = useState(false);

  // Auto-save function für Tab-Wechsel
  const autoSave = async () => {
    if (editing && editingPageId && (editTitle || editContent)) {
      try {
        await updatePage(editingPageId, editTitle, editContent);
        setEditing(false);
        setEditingPageId(null);
      } catch (error) {
        console.warn('Auto-save failed:', error);
      }
    }
  };

  // Register auto-save mit parent component
  useEffect(() => {
    if (onTabSave) {
      onTabSave(autoSave);
    }
    return () => {
      if (onTabSave) {
        onTabSave(null);
      }
    };
  }, [onTabSave, editing, editingPageId, editTitle, editContent]);

  useEffect(() => {
    if (sessionData?.sessionId) {
      loadStory();
    }
  }, [sessionData]);

  const loadStory = async () => {
  const sortPagesDesc = (pages = []) => {
    return [...pages].sort((a, b) => {
      // Prefer updated_at desc, fallback to created_at desc, then page_number desc
      const ua = a.updated_at ? new Date(a.updated_at).getTime() : 0;
      const ub = b.updated_at ? new Date(b.updated_at).getTime() : 0;
      if (ub !== ua) return ub - ua;
      const ca = a.created_at ? new Date(a.created_at).getTime() : 0;
        const sorted = { ...storyData, pages: sortPagesDesc(storyData.pages) };
        setStory(sorted);
        setCurrentPageIndex(0);

      const cb = b.created_at ? new Date(b.created_at).getTime() : 0;
      if (cb !== ca) return cb - ca;
      return (b.page_number || 0) - (a.page_number || 0);
    });
  };

    if (!sessionData?.sessionId) return;
    
    setLoading(true);
    try {
      const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/story/${sessionData.sessionId}`);
      if (response.ok) {
        const storyData = await response.json();
        setStory(storyData);
        
        // If no pages exist, create first page
        if (storyData.pages.length === 0) {
          await createNewPage("Kapitel 1", "");
        }
      } else {
        toast({ title: 'Fehler', description: 'Konnte Story nicht laden', variant: 'destructive' });
      }
    } catch (error) {
      console.error('Failed to load story:', error);
      toast({ title: 'Fehler', description: 'Verbindungsfehler beim Laden der Story', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const createNewPage = async (title = "", content = "") => {
    if (!sessionData?.sessionId || !sessionData?.dmName) return;
    
    setSaving(true);
    try {
      const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/api/story/${sessionData.sessionId}/pages?dm_name=${encodeURIComponent(sessionData.dmName)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: title || `Kapitel ${(story?.pages.length || 0) + 1}`, content })
        }
      );
      
      if (response.ok) {
        await loadStory(); // Reload to get updated story
        setCurrentPageIndex((story?.pages.length || 0)); // Go to new page
        toast({ title: 'Erfolg', description: 'Neue Seite erstellt' });
      } else {
        toast({ title: 'Fehler', description: 'Konnte Seite nicht erstellen', variant: 'destructive' });
      }
    } catch (error) {
      console.error('Failed to create page:', error);
      toast({ title: 'Fehler', description: 'Verbindungsfehler beim Erstellen der Seite', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };
        await loadStory(); // reload and resort
        // After save, ensure newest first and focus page 0
        setCurrentPageIndex(0);


  const updatePage = async (pageId, title, content) => {
    if (!sessionData?.sessionId) return;
    
    setSaving(true);
    try {
      const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/api/story/${sessionData.sessionId}/pages/${pageId}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, content })
        }
      );
      
      if (response.ok) {
        await loadStory(); // Reload to get updated story
        toast({ title: 'Erfolg', description: 'Seite gespeichert' });
      } else {
        toast({ title: 'Fehler', description: 'Konnte Seite nicht speichern', variant: 'destructive' });
      }
        await loadStory(); // reload and resort
        setCurrentPageIndex(0);

    } catch (error) {
      console.error('Failed to update page:', error);
      toast({ title: 'Fehler', description: 'Verbindungsfehler beim Speichern', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const deletePage = async (pageId) => {
    if (!sessionData?.sessionId || !window.confirm('Seite wirklich löschen?')) return;
    
    setSaving(true);
    try {
      const response = await fetch(
        `${process.env.REACT_APP_BACKEND_URL}/api/story/${sessionData.sessionId}/pages/${pageId}`,
        { method: 'DELETE' }
      );
      
      if (response.ok) {
        await loadStory(); // Reload to get updated story
        setCurrentPageIndex(0); // Go to first page
        toast({ title: 'Erfolg', description: 'Seite gelöscht' });
      } else {
        toast({ title: 'Fehler', description: 'Konnte Seite nicht löschen', variant: 'destructive' });
      }
    } catch (error) {
      console.error('Failed to delete page:', error);
      toast({ title: 'Fehler', description: 'Verbindungsfehler beim Löschen', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const startEditing = (page) => {
    setEditingPageId(page.id);
    setEditTitle(page.title);
    setEditContent(page.content);
    setEditing(true);
  };
    // clamp to newest-first ordering semantics: index 0 is the newest


  const saveEditing = async () => {
    if (editingPageId) {
      await updatePage(editingPageId, editTitle, editContent);
      setEditing(false);
      setEditingPageId(null);
    }
  };

  const cancelEditing = () => {
    setEditing(false);
    setEditingPageId(null);
    setEditTitle('');
    setEditContent('');
  };

  const navigatePage = (direction) => {
    if (!story?.pages) return;
    
    const newIndex = direction === 'prev' 
      ? Math.max(0, currentPageIndex - 1)
      : Math.min(story.pages.length - 1, currentPageIndex + 1);
    
    setCurrentPageIndex(newIndex);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-2 text-amber-700">
          <Loader2 className="w-5 h-5 animate-spin" />
          Lade Story...
        </div>
      </div>
    );
  }

  const currentPage = story?.pages?.[currentPageIndex];

  return (
    <div className="w-full h-full">
      <Card className="bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200 shadow-lg h-full">
        <CardHeader>
          <CardTitle className="text-amber-900 text-lg flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5" />
              Die Story
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            </div>
            <div className="flex items-center gap-2">
              {story?.pages && story.pages.length > 0 && (
                <span className="text-sm text-amber-700">
                  Seite {currentPageIndex + 1} von {story.pages.length}
                </span>
              )}
              <Button
                onClick={() => createNewPage()}
                size="sm"
                className="bg-amber-700 hover:bg-amber-800 text-white"
                disabled={saving}
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="h-full overflow-hidden">
          {!story?.pages || story.pages.length === 0 ? (
            <div className="text-center py-12">
              <div className="bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-200 rounded-lg p-8 max-w-md mx-auto">
                <FileText className="w-12 h-12 text-amber-600 mx-auto mb-4" />
                <h3 className="text-amber-900 text-lg font-semibold mb-2">Keine Story vorhanden</h3>
                <p className="text-amber-700 text-sm mb-4">
                  Erstellen Sie die erste Seite Ihrer Abenteuer-Story.
                </p>
                <Button onClick={() => createNewPage()}>
                  <Plus className="w-4 h-4 mr-2" />
                  Erste Seite erstellen
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col h-full">
              {/* Page Navigation */}
              <div className="flex items-center justify-between mb-4">
                <Button
                  onClick={() => navigatePage('prev')}
                  disabled={currentPageIndex === 0}
                  variant="outline"
                  size="sm"
                  className="border-amber-300 text-amber-800 hover:bg-amber-100"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Vorherige
                </Button>

                <div className="flex items-center gap-2">
                  {!editing && currentPage && (
                    <>
                      <Button
                        onClick={() => startEditing(currentPage)}
                        size="sm"
                        variant="outline"
                        className="border-amber-300 text-amber-800 hover:bg-amber-100"
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      {story.pages.length > 1 && (
                        <Button
                          onClick={() => deletePage(currentPage.id)}
                          size="sm"
                          variant="outline"
                          className="border-red-300 text-red-800 hover:bg-red-100"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </>
                  )}
                </div>

                <Button
                  onClick={() => navigatePage('next')}
                  disabled={currentPageIndex === story.pages.length - 1}
                  variant="outline"
                  size="sm"
                  className="border-amber-300 text-amber-800 hover:bg-amber-100"
                >
                  Nächste
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>

              {/* Page Content */}
              <div className="flex-1 overflow-y-auto">
                {currentPage && (
                  <Card className="border-amber-200">
                    <CardHeader>
                      {editing && editingPageId === currentPage.id ? (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label htmlFor="edit-title">Titel</Label>
                            <div className="flex gap-2">
                              <Button onClick={saveEditing} size="sm" disabled={saving}>
                                <Save className="w-4 h-4 mr-1" />
                                Speichern
                              </Button>
                              <Button onClick={cancelEditing} size="sm" variant="outline">
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                          <Input
                            id="edit-title"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="border-amber-300 focus:border-amber-500"
                          />
                        </div>
                      ) : (
                        <CardTitle className="text-amber-900">{currentPage.title}</CardTitle>
                      )}
                    </CardHeader>
                    <CardContent>
                      {editing && editingPageId === currentPage.id ? (
                        <div className="space-y-2">
                          <Label htmlFor="edit-content">Inhalt</Label>
                          <textarea
                            id="edit-content"
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            className="w-full h-96 p-3 border border-amber-300 rounded-md focus:outline-none focus:border-amber-500 resize-none"
                            placeholder="Schreiben Sie hier Ihre Story..."
                          />
                        </div>
                      ) : (
                        <div className="prose prose-amber max-w-none">
                          {currentPage.content ? (
                            <div className="whitespace-pre-wrap">{currentPage.content}</div>
                          ) : (
                            <div className="text-amber-600 italic">Noch kein Inhalt vorhanden...</div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Story;