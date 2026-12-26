import { ref } from 'vue';

const createBeep = (frequency: number, duration: number, type: OscillatorType = 'sine') => {
  const AudioContextClass =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioContext = new AudioContextClass();
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);

  oscillator.frequency.value = frequency;
  oscillator.type = type;

  gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);

  oscillator.start(audioContext.currentTime);
  oscillator.stop(audioContext.currentTime + duration);
};

export const useSoundFeedback = () => {
  const enabled = ref(true);

  const playSuccess = () => {
    if (!enabled.value) return;
    try {
      createBeep(523.25, 0.1);
      setTimeout(() => createBeep(659.25, 0.15), 100);
    } catch {
      console.warn('Audio not supported');
    }
  };

  const playCheckout = () => {
    if (!enabled.value) return;
    try {
      createBeep(659.25, 0.1);
      setTimeout(() => createBeep(523.25, 0.15), 100);
    } catch {
      console.warn('Audio not supported');
    }
  };

  const playError = () => {
    if (!enabled.value) return;
    try {
      createBeep(200, 0.3, 'square');
    } catch {
      console.warn('Audio not supported');
    }
  };

  const playClick = () => {
    if (!enabled.value) return;
    try {
      createBeep(800, 0.05);
    } catch {
      console.warn('Audio not supported');
    }
  };

  const toggleSound = () => {
    enabled.value = !enabled.value;
    return enabled.value;
  };

  return { playSuccess, playCheckout, playError, playClick, toggleSound, enabled };
};
