# Como ligar o OnboardingModal no src/App.tsx

1. Importe o componente:
   import { OnboardingModal } from './components/OnboardingModal';

2. Adicione o estado persistido:
   const ONBOARDING_KEY = 'ex-libris:onboarding-seen:v1';
   const [onboardingOpen, setOnboardingOpen] = useState<boolean>(() => {
     const stored = loadStoredUser();
     if (stored && !stored.isAnonymous) return false;
     try {
       return window.localStorage.getItem(ONBOARDING_KEY) !== '1';
     } catch {
       return true;
     }
   });

3. Renderize antes do AuthModal:
   <OnboardingModal
     open={onboardingOpen && !currentUser}
     onSkip={() => {
       try { window.localStorage.setItem(ONBOARDING_KEY, '1'); } catch {}
       setOnboardingOpen(false);
       setAuthModalOpen(false);
       setCurrentUser((prev) => prev || createAnonymousUser());
     }}
     onStartRegister={() => {
       try { window.localStorage.setItem(ONBOARDING_KEY, '1'); } catch {}
       setOnboardingOpen(false);
       setAuthModalOpen(true);
     }}
     onLoginExisting={() => {
       try { window.localStorage.setItem(ONBOARDING_KEY, '1'); } catch {}
       setOnboardingOpen(false);
       setAuthModalOpen(true);
     }}
   />
