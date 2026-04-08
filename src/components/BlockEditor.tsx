import React, { useState, useEffect, useRef, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { motion, Reorder, AnimatePresence } from 'motion/react';
import { 
  Type, 
  Heading1, 
  Image as ImageIcon, 
  Plus, 
  GripVertical, 
  Trash2, 
  Upload,
  Loader2
} from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { cn } from '@/src/lib/utils';
import { storage } from '../firebase';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';

export type BlockType = 'text' | 'h1' | 'h2' | 'image';

export interface Block {
  id: string;
  type: BlockType;
  content: string;
  metadata?: {
    url?: string;
    uploading?: boolean;
    progress?: number;
  };
}

interface BlockEditorProps {
  initialBlocks?: Block[];
  onChange: (blocks: Block[]) => void;
  onPublish: () => void;
}

export const BlockEditor: React.FC<BlockEditorProps> = ({ 
  initialBlocks = [{ id: uuidv4(), type: 'text', content: '' }], 
  onChange,
  onPublish
}) => {
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [slashMenu, setSlashMenu] = useState<{ id: string; visible: boolean }>({ id: '', visible: false });
  const containerRef = useRef<HTMLDivElement>(null);
  const blockRefs = useRef<{ [key: string]: HTMLTextAreaElement | HTMLInputElement | null }>({});

  // Sync with parent
  useEffect(() => {
    onChange(blocks);
  }, [blocks, onChange]);

  // LocalStorage Backup
  useEffect(() => {
    const interval = setInterval(() => {
      localStorage.setItem('cms_editor_backup', JSON.stringify(blocks));
    }, 5000);
    return () => clearInterval(interval);
  }, [blocks]);

  const updateBlock = (id: string, updates: Partial<Block>) => {
    setBlocks(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b));
  };

  const addBlock = (index: number, type: BlockType = 'text', content: string = '') => {
    const newBlock = { id: uuidv4(), type, content };
    const newBlocks = [...blocks];
    newBlocks.splice(index + 1, 0, newBlock);
    setBlocks(newBlocks);
    setActiveBlockId(newBlock.id);
    
    // Focus after render
    setTimeout(() => {
      blockRefs.current[newBlock.id]?.focus();
    }, 0);
  };

  const removeBlock = (id: string) => {
    if (blocks.length <= 1) return;
    setBlocks(prev => prev.filter(b => b.id !== id));
  };

  const handleKeyDown = (e: React.KeyboardEvent, index: number, block: Block) => {
    if (e.key === 'Enter' && block.type !== 'image') {
      e.preventDefault();
      addBlock(index);
    }
    if (e.key === 'Backspace' && block.content === '' && blocks.length > 1) {
      e.preventDefault();
      const prevBlock = blocks[index - 1];
      removeBlock(block.id);
      if (prevBlock) {
        setActiveBlockId(prevBlock.id);
        blockRefs.current[prevBlock.id]?.focus();
      }
    }
  };

  const handleContentChange = (id: string, content: string) => {
    // Markdown Shortcuts
    let type: BlockType = 'text';
    let newContent = content;

    if (content.startsWith('# ')) {
      type = 'h1';
      newContent = content.slice(2);
    } else if (content.startsWith('## ')) {
      type = 'h2';
      newContent = content.slice(3);
    }

    // Slash Command Detection
    if (content.endsWith('/')) {
      setSlashMenu({ id, visible: true });
    } else {
      setSlashMenu({ id: '', visible: false });
    }

    updateBlock(id, { content: newContent, type: type !== 'text' ? type : undefined });
  };

  const handleImageUpload = async (id: string, file: File) => {
    const storageRef = ref(storage, `cms-images/${uuidv4()}-${file.name}`);
    const uploadTask = uploadBytesResumable(storageRef, file);

    // Optimistic Preview
    const reader = new FileReader();
    reader.onload = (e) => {
      updateBlock(id, { 
        metadata: { url: e.target?.result as string, uploading: true, progress: 0 } 
      });
    };
    reader.readAsDataURL(file);

    uploadTask.on('state_changed', 
      (snapshot) => {
        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        updateBlock(id, { metadata: { ...blocks.find(b => b.id === id)?.metadata, progress } });
      }, 
      (error) => {
        console.error("Upload failed", error);
        updateBlock(id, { metadata: { uploading: false } });
      }, 
      async () => {
        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
        updateBlock(id, { content: downloadURL, metadata: { url: downloadURL, uploading: false } });
      }
    );
  };

  return (
    <div className="max-w-4xl mx-auto pb-32" ref={containerRef}>
      <Reorder.Group axis="y" values={blocks} onReorder={setBlocks} className="space-y-2">
        {blocks.map((block, index) => (
          <Reorder.Item 
            key={block.id} 
            value={block}
            className={cn(
              "group relative flex items-start gap-2 p-2 rounded-lg transition-colors",
              activeBlockId === block.id ? "bg-accent/30" : "hover:bg-accent/10"
            )}
          >
            <div className="flex flex-col gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <div className="cursor-grab active:cursor-grabbing p-1 hover:bg-accent rounded">
                <GripVertical className="w-4 h-4 text-muted-foreground" />
              </div>
            </div>

            <div className="flex-1 min-h-[48px]">
              {block.type === 'h1' && (
                <Input
                  ref={el => blockRefs.current[block.id] = el}
                  value={block.content}
                  onChange={e => handleContentChange(block.id, e.target.value)}
                  onKeyDown={e => handleKeyDown(e, index, block)}
                  onFocus={() => setActiveBlockId(block.id)}
                  placeholder="Heading 1"
                  className="text-3xl font-bold border-none shadow-none focus-visible:ring-0 h-auto p-0 bg-transparent"
                />
              )}
              {block.type === 'h2' && (
                <Input
                  ref={el => blockRefs.current[block.id] = el}
                  value={block.content}
                  onChange={e => handleContentChange(block.id, e.target.value)}
                  onKeyDown={e => handleKeyDown(e, index, block)}
                  onFocus={() => setActiveBlockId(block.id)}
                  placeholder="Heading 2"
                  className="text-2xl font-semibold border-none shadow-none focus-visible:ring-0 h-auto p-0 bg-transparent"
                />
              )}
              {block.type === 'text' && (
                <Textarea
                  ref={el => blockRefs.current[block.id] = el}
                  value={block.content}
                  onChange={e => handleContentChange(block.id, e.target.value)}
                  onKeyDown={e => handleKeyDown(e, index, block)}
                  onFocus={() => setActiveBlockId(block.id)}
                  placeholder="Type '/' for commands..."
                  className="resize-none border-none shadow-none focus-visible:ring-0 min-h-[48px] p-0 bg-transparent leading-relaxed"
                  rows={1}
                  style={{ height: 'auto' }}
                  onInput={(e) => {
                    const target = e.target as HTMLTextAreaElement;
                    target.style.height = 'auto';
                    target.style.height = `${target.scrollHeight}px`;
                  }}
                />
              )}
              {block.type === 'image' && (
                <div className="space-y-2">
                  {block.content || block.metadata?.url ? (
                    <div className="relative rounded-lg overflow-hidden group/img">
                      <img 
                        src={block.metadata?.url || block.content} 
                        alt="Uploaded content" 
                        className={cn("w-full h-auto max-h-[500px] object-cover", block.metadata?.uploading && "opacity-50")}
                      />
                      {block.metadata?.uploading && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                          <div className="flex flex-col items-center gap-2">
                            <Loader2 className="w-8 h-8 animate-spin text-white" />
                            <span className="text-white text-xs font-medium">{Math.round(block.metadata.progress || 0)}%</span>
                          </div>
                        </div>
                      )}
                      <Button 
                        variant="destructive" 
                        size="icon" 
                        className="absolute top-2 right-2 opacity-0 group-hover/img:opacity-100 transition-opacity"
                        onClick={() => removeBlock(block.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="border-2 border-dashed rounded-lg p-8 flex flex-col items-center justify-center gap-4 bg-muted/30">
                      <ImageIcon className="w-12 h-12 text-muted-foreground" />
                      <div className="flex flex-col items-center text-center">
                        <p className="text-sm font-medium">Upload an image</p>
                        <p className="text-xs text-muted-foreground">PNG, JPG, GIF up to 10MB</p>
                      </div>
                      <label className="cursor-pointer">
                        <Button variant="outline" className="pointer-events-none">
                          <Upload className="w-4 h-4 mr-2" />
                          Select File
                        </Button>
                        <input 
                          type="file" 
                          className="hidden" 
                          accept="image/*"
                          onChange={e => {
                            const file = e.target.files?.[0];
                            if (file) handleImageUpload(block.id, file);
                          }}
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>

            <AnimatePresence>
              {slashMenu.visible && slashMenu.id === block.id && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute left-10 top-full z-50 mt-2 w-48 bg-popover border rounded-xl shadow-xl p-1 overflow-hidden"
                >
                  <div className="px-2 py-1.5 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                    Turn into
                  </div>
                  <button 
                    className="w-full flex items-center gap-2 px-2 py-2 text-sm hover:bg-accent rounded-lg transition-colors"
                    onClick={() => {
                      updateBlock(block.id, { type: 'text', content: block.content.replace('/', '') });
                      setSlashMenu({ id: '', visible: false });
                    }}
                  >
                    <Type className="w-4 h-4" /> Text
                  </button>
                  <button 
                    className="w-full flex items-center gap-2 px-2 py-2 text-sm hover:bg-accent rounded-lg transition-colors"
                    onClick={() => {
                      updateBlock(block.id, { type: 'h1', content: block.content.replace('/', '') });
                      setSlashMenu({ id: '', visible: false });
                    }}
                  >
                    <Heading1 className="w-4 h-4" /> Heading 1
                  </button>
                  <button 
                    className="w-full flex items-center gap-2 px-2 py-2 text-sm hover:bg-accent rounded-lg transition-colors"
                    onClick={() => {
                      updateBlock(block.id, { type: 'image', content: '' });
                      setSlashMenu({ id: '', visible: false });
                    }}
                  >
                    <ImageIcon className="w-4 h-4" /> Image
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                onClick={() => removeBlock(block.id)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </Reorder.Item>
        ))}
      </Reorder.Group>

      <div className="mt-8 flex justify-center">
        <Button 
          variant="outline" 
          className="rounded-full h-12 px-6 gap-2 border-dashed"
          onClick={() => addBlock(blocks.length - 1)}
        >
          <Plus className="w-4 h-4" />
          Add Block
        </Button>
      </div>

      <div className="fixed bottom-8 right-8 z-50 flex items-center gap-4">
        <div className="hidden sm:block text-xs text-muted-foreground bg-background/80 backdrop-blur px-3 py-1 rounded-full border">
          Last saved: {new Date().toLocaleTimeString()}
        </div>
        <Button 
          size="lg" 
          className="rounded-full shadow-2xl px-8 h-14 text-lg font-bold"
          onClick={onPublish}
        >
          Publish
        </Button>
      </div>
    </div>
  );
};
