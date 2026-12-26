import { onBeforeUnmount, onMounted } from 'vue';

export interface ShortcutHandlers {
  onNewVisit?: () => void;
  onEscape?: () => void;
  onSearch?: () => void;
}

export const useKeyboardShortcuts = (handlers: ShortcutHandlers) => {
  const handleKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    const isInputFocused =
      target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || Boolean(target?.isContentEditable);

    if ((event.ctrlKey || event.metaKey) && event.key === 'n') {
      event.preventDefault();
      handlers.onNewVisit?.();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
      event.preventDefault();
      handlers.onSearch?.();
      return;
    }

    if (event.key === 'Escape') {
      handlers.onEscape?.();
      return;
    }

    if (event.key === '/' && !isInputFocused) {
      event.preventDefault();
      handlers.onSearch?.();
    }
  };

  onMounted(() => {
    window.addEventListener('keydown', handleKeyDown);
  });

  onBeforeUnmount(() => {
    window.removeEventListener('keydown', handleKeyDown);
  });
};
