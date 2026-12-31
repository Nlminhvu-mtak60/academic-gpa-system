import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { usePet, PetEvent } from '../../contexts/PetContext';
import { useAdvisorChat } from '../../hooks/useAdvisorChat';
import { GROUND, OwlEngine, PET_H, PET_W, PetFrame, PetInput, Reaction, restPose } from './owlEngine';
import { OwlSvg } from './OwlSvg';
import { getPetMeta } from './petCatalog';
import { playPetSound } from './petSounds';
import { petPageInfo } from './petPages';

const PetChatPanel = lazy(() => import('./PetChatPanel'));

const PANEL_W = 380;
const MOBILE_BREAKPOINT = 640;
const BUBBLE_MS = 8000;

interface Bubble {
  text: string;
  /** Question put in the chat box when the bubble is clicked. */
  prompt?: string;
}

const isNight = () => {
  const h = new Date().getHours();
  return h >= 23 || h < 5;
};

/** Height of the phone tab bar (0 where the sidebar replaces it): the pet walks on top of it. */
const navHeight = () => document.querySelector<HTMLElement>('[data-mobile-nav]')?.offsetHeight ?? 0;

const today = () => new Date().toISOString().slice(0, 10);

function readFlag(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

function writeFlag(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}

/**
 * The study companion: lives at the bottom of every student page, wanders, reacts, and opens the advisor chat.
 */
export const PetAssistant: React.FC = () => {
  const pet = usePet();
  const { user } = useAuth();
  const { language } = useLanguage();
  const location = useLocation();
  const vi = language === 'vi';
  const settings = pet?.settings;
  const species = settings?.species ?? 'owl';
  const meta = getPetMeta(species);

  const engineRef = useRef<OwlEngine | null>(null);
  if (!engineRef.current) engineRef.current = new OwlEngine(window.innerWidth - PET_W - 32);
  const engine = engineRef.current;

  const [frame, setFrame] = useState<PetFrame>(() => ({ pose: restPose(), x: engine.x, y: 0, asleep: false, sounds: [] }));
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelEverOpened, setPanelEverOpened] = useState(false);
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [coveredByModal, setCoveredByModal] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight });

  const [floor, setFloor] = useState(0);

  const page = useMemo(() => petPageInfo(location.pathname, language), [location.pathname, language]);
  const mobile = viewport.w < MOBILE_BREAKPOINT;

  const react = useCallback((reaction: Reaction) => engine.react(reaction), [engine]);
  const chat = useAdvisorChat({
    enabled: panelEverOpened,
    assistantName: settings?.name,
    onReply: mood => react(mood),
  });

  // Perform signature action when user switches pet species
  const prevSpecies = useRef(species);
  useEffect(() => {
    if (prevSpecies.current !== species) {
      prevSpecies.current = species;
      react('special');
      if (settings?.sound) playPetSound('hoot', species);
    }
  }, [species, react, settings?.sound]);

  // ---- live values read by the animation loop ----
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const lastPointerMove = useRef(0);
  const lastActivity = useRef(performance.now());
  const lastTyping = useRef(0);
  const hovering = useRef(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const press = useRef<{ x: number; y: number; id: number } | null>(null);
  const clicks = useRef<number[]>([]);
  const live = useRef({ panelOpen, sending: chat.sending, sound: !!settings?.sound, species, prop: page.prop, mobile, floor });
  live.current = { panelOpen, sending: chat.sending, sound: !!settings?.sound, species, prop: page.prop, mobile, floor };

  useEffect(() => { lastTyping.current = performance.now(); }, [chat.inputText]);

  // Global pointer/keyboard activity: gaze target, waking up, sleep timer
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY };
      lastPointerMove.current = lastActivity.current = performance.now();
    };
    const onActivity = () => { lastActivity.current = performance.now(); };
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      setFloor(navHeight());
    };
    onResize();
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('keydown', onActivity);
    window.addEventListener('wheel', onActivity, { passive: true });
    window.addEventListener('touchstart', onActivity, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('wheel', onActivity);
      window.removeEventListener('touchstart', onActivity);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Step aside while the page shows a dialog (score entry, delete confirmation…) so the pet never covers it
  useEffect(() => {
    let scheduled = false;
    const check = () => {
      scheduled = false;
      const overlays = Array.from(document.querySelectorAll<HTMLElement>('.fixed.inset-0'));
      setCoveredByModal(overlays.some(el => !el.closest('[data-pet-root]')));
    };
    const observer = new MutationObserver(() => {
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(check);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    check();
    return () => observer.disconnect();
  }, []);

  // Animation loop
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0;
    let last = performance.now();
    let prev: PetFrame | null = null;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) {
        last = now;
        return;
      }
      // A sleeping pet barely moves: ~12 fps is plenty
      if (prev?.asleep && now - last < 80) return;
      const dt = (now - last) / 1000;
      last = now;

      const main = document.querySelector('main');
      const { panelOpen: open, sending, sound, species: sp, prop, mobile: isMobile, floor: floorH } = live.current;
      const input: PetInput = {
        dt,
        pointer: pointer.current,
        pointerIdle: (now - lastPointerMove.current) / 1000,
        userIdle: (now - lastActivity.current) / 1000,
        hovering: hovering.current,
        drag: drag.current,
        panelOpen: open,
        panelSide: engine.x + PET_W / 2 > window.innerWidth / 2 ? -1 : 1,
        typing: now - lastTyping.current < 1500,
        waiting: sending,
        viewportW: window.innerWidth,
        viewportH: window.innerHeight - floorH,
        minX: isMobile ? 0 : Math.max(0, main?.getBoundingClientRect().left ?? 0),
        reducedMotion: reducedMotion.matches,
        pageProp: prop,
        night: isNight(),
      };
      const next = engine.update(input);
      if (sound) next.sounds.forEach(s => playPetSound(s, sp));
      prev = next;
      setFrame(next);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  const showBubble = useCallback((b: Bubble) => {
    if (live.current.panelOpen) return;
    setBubble(b);
  }, []);

  useEffect(() => {
    if (!bubble) return;
    const timer = window.setTimeout(() => setBubble(null), BUBBLE_MS);
    return () => window.clearTimeout(timer);
  }, [bubble]);

  // Greeting once a day, and a late-night reminder once a night
  useEffect(() => {
    if (!settings?.enabled || !settings.proactive || !user) return;
    const timer = window.setTimeout(() => {
      const name = user.firstName || '';
      const greetKey = `pet.greeted.${user.id}`;
      const nightKey = `pet.night.${user.id}`;
      if (isNight() && readFlag(nightKey) !== today()) {
        writeFlag(nightKey, today());
        showBubble({ text: vi ? `Khuya rồi đó ${name}, nhớ ngủ sớm để mai học tốt nha 😴` : `It's late, ${name}. Get some sleep! 😴` });
      } else if (readFlag(greetKey) !== today()) {
        writeFlag(greetKey, today());
        const h = new Date().getHours();
        const part = vi
          ? (h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối')
          : (h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening');
        react('happy');
        showBubble({
          text: vi ? `${part}, ${name}! Cần gì cứ bấm vào mình nhé ${meta.emoji}` : `${part}, ${name}! Tap me whenever you need help ${meta.emoji}`,
        });
      }
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [settings?.enabled, settings?.proactive, user, vi, react, showBubble, meta.emoji]);

  // App events (e.g. a score was just saved)
  useEffect(() => {
    if (!pet) return;
    return pet.subscribe((event: PetEvent) => {
      if (event.type === 'react') {
        react(event.reaction);
        return;
      }
      if (event.type === 'open') {
        openPanelRef.current(event.prompt);
        react('happy');
        return;
      }
      const { courseName, courseScore, letterGrade, isPass } = event;
      if (courseScore === null) return;
      const proactive = pet.settings.proactive;
      if (isPass === false) {
        react('concerned');
        if (proactive) {
          showBubble({
            text: vi ? `Đừng buồn nhé… Mình cùng tìm cách cải thiện ${courseName}?` : `Don't be sad… shall we plan how to improve ${courseName}?`,
            prompt: vi ? `Mình vừa trượt môn ${courseName} (${courseScore}). Mình nên làm gì tiếp theo?` : `I just failed ${courseName} (${courseScore}). What should I do next?`,
          });
        }
      } else if (courseScore >= 8.5) {
        react('celebrate');
        if (proactive) showBubble({ text: vi ? `Wow, ${courseName} được ${letterGrade}! Quá đỉnh 🎉` : `Wow, ${letterGrade} in ${courseName}! 🎉` });
      } else if (courseScore >= 7) {
        react('happy');
        if (proactive) showBubble({ text: vi ? `Tốt lắm! ${courseName}: ${courseScore} (${letterGrade}) 👏` : `Nice! ${courseName}: ${courseScore} (${letterGrade}) 👏` });
      } else {
        react('encouraging');
        if (proactive) {
          showBubble({
            text: vi ? `Qua ${courseName} rồi! Lần sau mình cố thêm chút nữa nha 💪` : `You passed ${courseName}! Let's push a bit more next time 💪`,
            prompt: vi ? `Làm sao để cải thiện điểm các môn giống ${courseName}?` : `How can I score higher in courses like ${courseName}?`,
          });
        }
      }
    });
  }, [pet, react, showBubble, vi]);

  const openPanel = useCallback((prompt?: string) => {
    setPanelEverOpened(true);
    setPanelOpen(true);
    setBubble(null);
    if (prompt) chat.setInputText(prompt);
  }, [chat]);

  // Lets app events open the panel without re-subscribing whenever openPanel changes
  const openPanelRef = useRef(openPanel);
  openPanelRef.current = openPanel;

  const togglePanel = useCallback(() => {
    if (panelOpen) setPanelOpen(false);
    else openPanel();
  }, [panelOpen, openPanel]);

  // Esc and clicks outside close the panel
  useEffect(() => {
    if (!panelOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanelOpen(false); };
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      // Clicks inside another dialog (e.g. the AI consent prompt raised by sending) keep the panel open
      if (target && !target.closest('[data-pet-root]') && !target.closest('.fixed.inset-0')) setPanelOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [panelOpen]);

  // ---- pointer on the pet: click, rapid clicks, drag & drop ----
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    press.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!press.current) return;
    const moved = Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y);
    if (drag.current || moved > 6) {
      drag.current = { x: e.clientX, y: e.clientY };
      if (!dragging) {
        setDragging(true);
        setBubble(null);
      }
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!press.current) return;
    e.currentTarget.releasePointerCapture(press.current.id);
    press.current = null;
    if (drag.current) {
      drag.current = null;
      setDragging(false);
      return;
    }
    // Click: open/close the chat; four quick clicks make the pet dizzy
    const now = performance.now();
    clicks.current = [...clicks.current.filter(t => now - t < 1600), now];
    if (clicks.current.length >= 4) {
      clicks.current = [];
      react('dizzy');
      return;
    }
    if (settings?.sound) playPetSound('hoot', species);
    togglePanel();
  };

  if (!pet || !settings?.enabled) return null;

  const hidden = coveredByModal && !panelOpen;
  const petLeft = frame.x;
  const petBottom = floor + GROUND + frame.y;
  const shadowScale = 1 - Math.min(frame.y, 260) / 420;

  const panelStyle: React.CSSProperties = mobile
    ? { left: 0, right: 0, bottom: 0, height: '78vh' }
    : {
        width: PANEL_W,
        height: Math.min(560, viewport.h - 120),
        bottom: floor + GROUND + 8,
        left: petLeft + PET_W / 2 > viewport.w / 2
          ? Math.max(12, petLeft - PANEL_W - 8)
          : Math.min(viewport.w - PANEL_W - 12, petLeft + PET_W + 8),
      };

  return (
    <div data-pet-root>
      <div
        aria-hidden
        className="fixed pointer-events-none rounded-full bg-black/20 dark:bg-black/40 blur-[2px] transition-opacity"
        style={{
          left: petLeft + PET_W / 2 - 26 * shadowScale,
          bottom: floor + GROUND - 3,
          width: 52 * shadowScale,
          height: 9 * shadowScale,
          opacity: hidden || (mobile && panelOpen) ? 0 : 0.9 * shadowScale,
          zIndex: 40,
        }}
      />

      <div
        role="button"
        tabIndex={0}
        aria-label={vi ? `Trò chuyện với ${settings.name}` : `Chat with ${settings.name}`}
        aria-expanded={panelOpen}
        title={settings.name}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerEnter={() => { hovering.current = true; }}
        onPointerLeave={() => { hovering.current = false; }}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            togglePanel();
          }
        }}
        className="fixed select-none outline-none focus-visible:ring-4 focus-visible:ring-indigo-400/60 rounded-full transition-opacity duration-300"
        style={{
          left: petLeft,
          bottom: petBottom,
          width: PET_W,
          height: PET_H,
          zIndex: 45,
          touchAction: 'none',
          cursor: dragging ? 'grabbing' : 'grab',
          opacity: hidden || (mobile && panelOpen) ? 0 : 1,
          pointerEvents: hidden || (mobile && panelOpen) ? 'none' : 'auto',
        }}
      >
        <OwlSvg pose={frame.pose} width={PET_W} species={species} />
      </div>

      {bubble && !hidden && !panelOpen && (
        <div
          className="fixed z-[46] max-w-[240px]"
          style={{
            bottom: petBottom + PET_H - 6,
            ...(petLeft + PET_W / 2 > viewport.w / 2
              ? { right: Math.max(8, viewport.w - petLeft - PET_W + 4) }
              : { left: Math.max(8, petLeft + 4) }),
          }}
        >
          <div className="relative bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg px-3.5 py-2.5 pr-7">
            <button
              type="button"
              onClick={() => openPanel(bubble.prompt)}
              className="text-left text-xs font-semibold text-gray-800 dark:text-gray-100 leading-relaxed"
            >
              {bubble.text}
              {bubble.prompt && (
                <span className="block mt-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                  {vi ? 'Bấm để hỏi mình →' : 'Tap to ask me →'}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setBubble(null)}
              className="absolute top-1.5 right-1.5 p-0.5 rounded text-gray-400 hover:text-gray-600"
              aria-label={vi ? 'Đóng' : 'Dismiss'}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {panelOpen && (
        <Suspense fallback={null}>
          <PetChatPanel
            chat={chat}
            settings={settings}
            updateSettings={pet.updateSettings}
            onSpecial={() => react('special')}
            suggestions={page.suggestions}
            style={panelStyle}
            mobile={mobile}
            onClose={() => setPanelOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
