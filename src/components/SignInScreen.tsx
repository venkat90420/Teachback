import { useState } from 'react';
import { ArrowRight, BrainCircuit, CheckCircle2, Layers, ShieldCheck, Sparkles, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export function SignInScreen() {
  const { signInWithGoogle, authError } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [imgFailed, setImgFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAFAFC] dark:bg-[#090912] text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="w-full max-w-[1200px] mx-auto px-6 py-5 flex items-center justify-between gap-8 border-b border-slate-200/80 dark:border-[#252642]">
        <div className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          TeachBack AI
        </div>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
          <a href="#workflow" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0">
            Agent Loop
          </a>
          <a href="#demo-preview" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0">
            CNN Demo
          </a>
          <a href="#capabilities" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0">
            Verification
          </a>
        </nav>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="p-2 rounded-lg border border-slate-200 dark:border-[#252642] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#151629] transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-6 py-12 lg:py-16 space-y-16">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
              Reverse Learning Studio · Protégé Effect Engine
            </div>

            <h1 className="font-display text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12] [text-wrap:balance]">
              Don&apos;t just learn it. Teach it. Prove it.
            </h1>

            <p className="text-base lg:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Flip the classroom. You take the role of the teacher while an adaptive AI student probes your reasoning, exposes hidden knowledge gaps, challenges misconceptions, and verifies real-world mastery.
            </p>

            {authError && (
              <div className="p-3.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-sm text-rose-700 dark:text-rose-300">
                {authError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={signInWithGoogle}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Continue with Google to Start</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Persistent PostgreSQL memory · PDF &amp; Topic support · CNN Demo included
              </span>
            </div>
          </div>

          <div id="demo-preview" className="lg:col-span-6">
            <div className="h-full rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] overflow-hidden flex flex-col">
              <div className="relative aspect-video w-full bg-slate-100 dark:bg-[#0F101E] overflow-hidden">
                {!imgFailed ? (
                  <img
                    src="/src/assets/images/cnn_demo_visual_1796482277499.jpg"
                    alt="Convolutional Neural Network feature map layers visualization"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-indigo-50 to-violet-100 dark:from-indigo-950 dark:to-violet-950 text-indigo-700 dark:text-indigo-300">
                    <Layers className="w-10 h-10" />
                    <span className="text-sm font-medium">CNN Feature Map Architecture</span>
                  </div>
                )}
              </div>

              <div className="p-6 flex items-center gap-4 border-t border-slate-200 dark:border-[#252642]">
                <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200 dark:border-[#252642] shrink-0 bg-slate-100 dark:bg-[#0F101E]">
                  {!avatarFailed ? (
                    <img
                      src="/src/assets/images/ai_student_avatar_1796482276381.jpg"
                      alt="AI Student scholar avatar"
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                      <BrainCircuit className="w-6 h-6" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                    Included Demo Mode · Convolutional Neural Networks
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-200 mt-0.5">
                    &ldquo;Why do we slide a small shared kernel across pixels instead of connecting every pixel directly to a dense hidden layer?&rdquo;
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="workflow" className="border-t border-slate-200 dark:border-[#252642] pt-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Autonomous Pedagogical Loop
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Every explanation triggers an eight-stage diagnostic cycle that updates your persistent concept graph.
              </p>
            </div>
          </div>

          <div id="capabilities" className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] space-y-2">
              <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Knowledge Gap &amp; Misconception Detection
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Identifies missing fundamentals, circular definitions, and flawed mental models, then plots them on an interactive React Flow Knowledge Map.
              </p>
            </div>

            <div className="p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] space-y-2">
              <CheckCircle2 className="w-5 h-5 text-violet-600 dark:text-violet-400" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Personalized Recovery &amp; Reassessment
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                When gaps surface, the AI student delivers targeted analogies, micro-lessons, and hints, then asks focused follow-ups until repair is proven.
              </p>
            </div>

            <div className="p-6 rounded-xl border border-slate-200 dark:border-[#252642] bg-white dark:bg-[#151629] space-y-2">
              <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Practical Verification &amp; Rubric Scoring
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Measures initial vs. final understanding with authentic assessment scores and challenges you with real-world applied scenarios in the Practice Lab.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
