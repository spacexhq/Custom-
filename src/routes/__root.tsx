import React from 'react';
import { createRootRoute, Link, Outlet } from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/router-devtools';
import { Button } from '../components/ui/button';
import { LayoutDashboard, LogOut, LogIn, Home, Settings, FileText } from 'lucide-react';
import { Toaster } from '../components/ui/sonner';

export const Route = createRootRoute({
  component: () => {
    return (
      <div className="min-h-screen flex flex-col bg-background text-foreground font-sans">
        <header className="border-b sticky top-0 bg-background/95 backdrop-blur z-50">
          <div className="container mx-auto px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-8">
              <Link to="/" className="font-bold text-xl tracking-tight flex items-center gap-2">
                <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-primary-foreground">
                  T
                </div>
                TanStack CMS
              </Link>
              <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
                <Link to="/" className="[&.active]:text-primary text-muted-foreground transition-colors hover:text-primary">
                  Home
                </Link>
                <Link to="/dashboard" className="[&.active]:text-primary text-muted-foreground transition-colors hover:text-primary">
                  Dashboard
                </Link>
              </nav>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground italic">
                Guest Mode
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1">
          <Outlet />
        </main>

        <footer className="border-t py-8 bg-muted/30">
          <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} TanStack CMS. Built with TanStack & Firebase.
          </div>
        </footer>
        
        <Toaster />
        {process.env.NODE_ENV === 'development' && <TanStackRouterDevtools />}
      </div>
    );
  },
});
