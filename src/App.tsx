import React, { useState, useEffect } from 'react';
import { createRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { Route as rootRoute } from './routes/__root';
import { auth, db } from './firebase';
import { Button } from './components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './components/ui/card';
import { Input } from './components/ui/input';
import { Textarea } from './components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './components/ui/table';
import { Badge } from './components/ui/badge';
import { ErrorBoundary } from './components/ErrorBoundary';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { collection, query, where, orderBy, onSnapshot, limit, addDoc, serverTimestamp, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { FileText, Plus, Settings as SettingsIcon, LayoutDashboard, Trash2, Edit, ChevronLeft } from 'lucide-react';
import { BlockEditor, Block } from './components/BlockEditor';

const queryClient = new QueryClient();

// Block Renderer for public and preview
const BlockRenderer = ({ blocks }: { blocks: Block[] }) => {
  if (!blocks || !Array.isArray(blocks)) return null;
  
  return (
    <div className="space-y-6">
      {blocks.map((block) => {
        switch (block.type) {
          case 'h1':
            return <h1 key={block.id} className="text-4xl font-extrabold tracking-tight">{block.content}</h1>;
          case 'h2':
            return <h2 key={block.id} className="text-3xl font-bold tracking-tight">{block.content}</h2>;
          case 'image':
            return (
              <div key={block.id} className="rounded-xl overflow-hidden shadow-lg">
                <img src={block.content} alt="" className="w-full h-auto" />
              </div>
            );
          default:
            return <p key={block.id} className="text-lg leading-relaxed text-muted-foreground whitespace-pre-wrap">{block.content}</p>;
        }
      })}
    </div>
  );
};

// Public Home Route
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: function Index() {
    const [posts, setPosts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
      const q = query(
        collection(db, 'posts'),
        where('status', '==', 'published'),
        orderBy('createdAt', 'desc'),
        limit(10)
      );

      const unsubscribe = onSnapshot(q, (snapshot) => {
        setPosts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        setLoading(false);
      });

      return () => unsubscribe();
    }, []);

    return (
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-3xl mx-auto space-y-12">
          <section className="text-center space-y-4">
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">
              Latest Articles
            </h1>
            <p className="text-xl text-muted-foreground">
              Insights, tutorials, and stories from our community.
            </p>
          </section>

          {loading ? (
            <div className="space-y-8">
              {[1, 2, 3].map(i => (
                <Card key={i} className="animate-pulse">
                  <div className="h-48 bg-muted rounded-t-lg" />
                  <CardHeader>
                    <div className="h-6 bg-muted rounded w-3/4" />
                  </CardHeader>
                </Card>
              ))}
            </div>
          ) : posts.length > 0 ? (
            <div className="grid gap-12">
              {posts.map(post => (
                <article key={post.id} className="space-y-6">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">{post.authorName}</span>
                    <span>•</span>
                    <span>{post.createdAt?.seconds ? new Date(post.createdAt.seconds * 1000).toLocaleDateString() : 'Just now'}</span>
                  </div>
                  <h2 className="text-3xl font-bold tracking-tight">{post.title}</h2>
                  <BlockRenderer blocks={post.content} />
                  <hr className="border-muted mt-12" />
                </article>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-muted/20 rounded-2xl border-2 border-dashed">
              <p className="text-muted-foreground">No posts found yet.</p>
            </div>
          )}
        </div>
      </div>
    );
  },
});

// Login Route (Redirect to dashboard since auth is removed)
const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: function Login() {
    useEffect(() => {
      window.location.href = '/dashboard';
    }, []);
    return <div className="p-8">Redirecting...</div>;
  },
});

// Dashboard Layout Component
function DashboardLayout({ children, title }: { children: React.ReactNode, title: string }) {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row gap-8">
        <aside className="w-full md:w-64 space-y-2">
          <Button variant="ghost" className="w-full justify-start gap-2" onClick={() => window.location.href = '/dashboard'}>
            <LayoutDashboard className="w-4 h-4" />
            Overview
          </Button>
          <Button variant="ghost" className="w-full justify-start gap-2" onClick={() => window.location.href = '/dashboard/posts'}>
            <FileText className="w-4 h-4" />
            Posts
          </Button>
          <Button variant="ghost" className="w-full justify-start gap-2" onClick={() => window.location.href = '/dashboard/settings'}>
            <SettingsIcon className="w-4 h-4" />
            Settings
          </Button>
        </aside>
        <main className="flex-1 space-y-8">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

// Dashboard Overview Route
const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard',
  component: function Dashboard() {
    const [stats, setStats] = useState({ total: 0, published: 0, drafts: 0 });

    useEffect(() => {
      const q = query(collection(db, 'posts'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const docs = snapshot.docs.map(d => d.data());
        setStats({
          total: docs.length,
          published: docs.filter(d => d.status === 'published').length,
          drafts: docs.filter(d => d.status === 'draft').length
        });
      });
      return () => unsubscribe();
    }, []);

    return (
      <DashboardLayout title="Dashboard Overview">
        <div className="grid sm:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Posts</CardDescription>
              <CardTitle className="text-4xl">{stats.total}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Published</CardDescription>
              <CardTitle className="text-4xl">{stats.published}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Drafts</CardDescription>
              <CardTitle className="text-4xl">{stats.drafts}</CardTitle>
            </CardHeader>
          </Card>
        </div>
      </DashboardLayout>
    );
  },
});

// Dashboard Posts Route
const postsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard/posts',
  component: function Posts() {
    const [posts, setPosts] = useState<any[]>([]);
    const [isEditing, setIsEditing] = useState(false);
    const [activePost, setActivePost] = useState<any>(null);
    const [postTitle, setPostTitle] = useState('');
    const [blocks, setBlocks] = useState<Block[]>([{ id: '1', type: 'text', content: '' }]);

    useEffect(() => {
      const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        setPosts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      });
      return () => unsubscribe();
    }, []);

    const handlePublish = async () => {
      if (!postTitle) {
        toast.error("Please add a title");
        return;
      }
      try {
        const postData = {
          title: postTitle,
          content: blocks,
          slug: postTitle.toLowerCase().replace(/ /g, '-'),
          authorId: 'guest-user',
          authorName: 'Guest Author',
          status: 'published',
          updatedAt: serverTimestamp()
        };

        if (activePost) {
          await updateDoc(doc(db, 'posts', activePost.id), postData);
          toast.success("Post updated");
        } else {
          await addDoc(collection(db, 'posts'), {
            ...postData,
            createdAt: serverTimestamp()
          });
          toast.success("Post published");
        }
        setIsEditing(false);
        setActivePost(null);
        setPostTitle('');
        setBlocks([{ id: '1', type: 'text', content: '' }]);
      } catch (e) {
        toast.error("Failed to publish");
      }
    };

    const handleEdit = (post: any) => {
      setActivePost(post);
      setPostTitle(post.title);
      setBlocks(post.content || [{ id: '1', type: 'text', content: '' }]);
      setIsEditing(true);
    };

    const handleDelete = async (id: string) => {
      if (confirm("Are you sure?")) {
        await deleteDoc(doc(db, 'posts', id));
        toast.success("Post deleted");
      }
    };

    if (isEditing) {
      return (
        <div className="min-h-screen bg-background">
          <header className="border-b sticky top-0 bg-background/95 backdrop-blur z-50">
            <div className="container mx-auto px-4 h-16 flex items-center justify-between">
              <Button variant="ghost" onClick={() => setIsEditing(false)} className="gap-2">
                <ChevronLeft className="w-4 h-4" />
                Back
              </Button>
              <Input 
                value={postTitle} 
                onChange={e => setPostTitle(e.target.value)} 
                placeholder="Post Title" 
                className="max-w-md border-none text-xl font-bold focus-visible:ring-0 shadow-none text-center"
              />
              <div className="w-[100px]" /> {/* Spacer */}
            </div>
          </header>
          <div className="container mx-auto px-4 py-12">
            <BlockEditor 
              initialBlocks={blocks} 
              onChange={setBlocks} 
              onPublish={handlePublish} 
            />
          </div>
        </div>
      );
    }

    return (
      <DashboardLayout title="Manage Posts">
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => {
              setActivePost(null);
              setPostTitle('');
              setBlocks([{ id: '1', type: 'text', content: '' }]);
              setIsEditing(true);
            }} className="gap-2 h-12 px-6 rounded-full shadow-lg">
              <Plus className="w-4 h-4" />
              New Post
            </Button>
          </div>

          <Card className="overflow-hidden border-none shadow-sm bg-muted/30">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="font-bold">Title</TableHead>
                  <TableHead className="font-bold">Status</TableHead>
                  <TableHead className="font-bold">Date</TableHead>
                  <TableHead className="text-right font-bold">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {posts.map(post => (
                  <TableRow key={post.id} className="group hover:bg-background transition-colors">
                    <TableCell className="font-medium">{post.title}</TableCell>
                    <TableCell>
                      <Badge variant={post.status === 'published' ? 'default' : 'secondary'} className="rounded-full">
                        {post.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {post.createdAt?.seconds ? new Date(post.createdAt.seconds * 1000).toLocaleDateString() : 'Pending'}
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button variant="ghost" size="icon" className="rounded-full h-10 w-10" onClick={() => handleEdit(post)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="rounded-full h-10 w-10 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleDelete(post.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {posts.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-20 text-muted-foreground italic">
                      No posts found. Create your first one!
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </div>
      </DashboardLayout>
    );
  },
});

// Dashboard Settings Route
const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard/settings',
  component: function Settings() {
    const [settings, setSettings] = useState({ siteName: '', siteDescription: '' });

    useEffect(() => {
      const unsubscribe = onSnapshot(doc(db, 'settings', 'global'), (doc) => {
        if (doc.exists()) {
          setSettings(doc.data() as any);
        }
      });
      return () => unsubscribe();
    }, []);

    const handleSave = async () => {
      try {
        await updateDoc(doc(db, 'settings', 'global'), settings);
        toast.success("Settings updated");
      } catch (e) {
        toast.error("Failed to update settings (Admin only)");
      }
    };

    return (
      <DashboardLayout title="Site Settings">
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>General Configuration</CardTitle>
            <CardDescription>Manage your site's global identity</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Site Name</label>
              <Input 
                value={settings.siteName} 
                onChange={e => setSettings({...settings, siteName: e.target.value})} 
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Description</label>
              <Textarea 
                value={settings.siteDescription} 
                onChange={e => setSettings({...settings, siteDescription: e.target.value})} 
              />
            </div>
            <Button onClick={handleSave}>Save Changes</Button>
          </CardContent>
        </Card>
      </DashboardLayout>
    );
  },
});

const routeTree = rootRoute.addChildren([indexRoute, loginRoute, dashboardRoute, postsRoute, settingsRoute]);

// @ts-ignore
const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
