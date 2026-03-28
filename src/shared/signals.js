let activeEffect = null;

const cleanupEffect = (effect) => {
  for (const dependencies of effect.dependencies) {
    dependencies.delete(effect);
  }

  effect.dependencies.clear();
};

export const createSignal = (initialValue) => {
  let value = initialValue;
  const subscribers = new Set();

  const get = () => {
    if (activeEffect) {
      subscribers.add(activeEffect);
      activeEffect.dependencies.add(subscribers);
    }

    return value;
  };

  const set = (nextValue) => {
    const resolvedValue = typeof nextValue === 'function' ? nextValue(value) : nextValue;

    if (Object.is(resolvedValue, value)) {
      return value;
    }

    value = resolvedValue;

    for (const subscriber of [...subscribers]) {
      if (typeof subscriber === 'function') {
        subscriber(value);
        continue;
      }

      subscriber.run();
    }

    return value;
  };

  return {
    get,
    set,
    subscribe(callback) {
      subscribers.add(callback);

      return () => subscribers.delete(callback);
    },
  };
};

export const createEffect = (effectFn) => {
  const effect = {
    dependencies: new Set(),
    cleanup: undefined,
    run() {
      cleanupEffect(effect);

      if (typeof effect.cleanup === 'function') {
        effect.cleanup();
      }

      const previousEffect = activeEffect;
      activeEffect = effect;
      effect.cleanup = effectFn();
      activeEffect = previousEffect;
    },
  };

  effect.run();

  return () => {
    cleanupEffect(effect);

    if (typeof effect.cleanup === 'function') {
      effect.cleanup();
    }
  };
};

export const createComputed = (computeFn) => {
  const computed = createSignal(computeFn());

  createEffect(() => {
    computed.set(computeFn());
  });

  return computed;
};
