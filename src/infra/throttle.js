/*
 * Purpose: Provide timing utilities for rate-limiting repeated function calls.
 * Public APIs: throttle(fn, ms), debounce(fn,ms)
 */

export const throttle = (fn, ms) => {
    let isThrottled = false;

    return (...args) => {
        if (isThrottled) {
            return;
        }

        fn(...args);
        isThrottled = true;

        setTimeout(() => {
          isThrottled = false;
        }, ms);
    };
};

export const debounce = (fn, ms) => {
    let timeoutId;

    return (...args) => {
        clearTimeout(timeoutId);

        timeoutId = setTimeout(() => {
            fn(...args);
        }, ms);
    };
};