import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { describe, expect, it } from 'vitest';
import VisitorPhoto from '../VisitorPhoto.vue';

const StubAuthenticatedImage = defineComponent({
  props: ['src', 'alt', 'class'],
  emits: ['error'],
  setup(props, { emit }) {
    return () =>
      h('img', {
        src: props.src,
        alt: props.alt ?? '',
        class: props.class,
        onError: (e: Event) => emit('error', e),
      });
  },
});

describe('VisitorPhoto', () => {
  it('uses a local initial when the authenticated image fails', async () => {
    const wrapper = mount(VisitorPhoto, {
      props: { src: '/api/v1/visitors/fixture/photo', alt: 'Visitante ficticio', name: 'Ficticio Prueba' },
      global: { stubs: { AuthenticatedImage: StubAuthenticatedImage } },
    });
    await wrapper.find('img').trigger('error');
    const fallback = wrapper.find('[role="img"]');
    expect(fallback.attributes('aria-label')).toBe('Visitante ficticio, sin fotografía');
    expect(fallback.text()).toBe('F');
    expect(wrapper.find('[src^="http"]').exists()).toBe(false);
  });

  it('shows the local initial when no photo is available', () => {
    const wrapper = mount(VisitorPhoto, {
      props: { alt: 'Visitante ficticio', name: 'Ficticio Prueba' },
      global: { stubs: { AuthenticatedImage: StubAuthenticatedImage } },
    });
    const fallback = wrapper.find('[role="img"]');
    expect(fallback.attributes('aria-label')).toBe('Visitante ficticio, sin fotografía');
    expect(fallback.text()).toBe('F');
  });

  it('tries a new photo source after the previous source failed', async () => {
    const wrapper = mount(VisitorPhoto, {
      props: { src: '/api/v1/visitors/fixture/photo-old', alt: 'Visitante ficticio', name: 'Ficticio Prueba' },
      global: { stubs: { AuthenticatedImage: StubAuthenticatedImage } },
    });
    await wrapper.find('img').trigger('error');
    await wrapper.setProps({ src: '/api/v1/visitors/fixture/photo-new' });
    expect(wrapper.find('img').attributes('src')).toBe('/api/v1/visitors/fixture/photo-new');
  });
});
