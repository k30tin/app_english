import React, { useEffect, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { AuthLanding } from './components/AuthLanding';
import { StudentPortal } from './components/StudentPortal';
import { TeacherPortal } from './components/TeacherPortal';
import { ParentPortal } from './components/ParentPortal';

export const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [parentLookupCode, setParentLookupCode] = useState<string | null>(null);

  useEffect(() => {
    // Preload speechSynthesis voices early on mobile/desktop browsers
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setInitializing(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) {
        setParentLookupCode(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
  };

  if (initializing) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-sky-50">
        <div className="text-6xl animate-float mb-3">🐉</div>
        <div className="font-extrabold text-sky-800">Đang khởi động English Buddy 4...</div>
      </div>
    );
  }

  if (parentLookupCode) {
    return (
      <ParentPortal
        initialStudentCode={parentLookupCode}
        onBack={() => setParentLookupCode(null)}
      />
    );
  }

  if (session?.user) {
    const role = session.user.app_metadata?.role;
    const isStudentEmail = session.user.email?.endsWith('@hs.english4.app');

    if (role === 'student' || isStudentEmail) {
      return (
        <StudentPortal
          userId={session.user.id}
          accessToken={session.access_token}
          onSignOut={handleSignOut}
        />
      );
    }

    return (
      <TeacherPortal
        userId={session.user.id}
        userEmail={session.user.email || ''}
        accessToken={session.access_token}
        onSignOut={handleSignOut}
      />
    );
  }

  return <AuthLanding onOpenParentReport={(code) => setParentLookupCode(code)} />;
};

export default App;
