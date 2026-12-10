// PM API helpers for JavaScript scripting
// Postman-like API for pre/post request scripts

class PMAssert {
  constructor(value, negate = false) {
    this.value = value;
    this.negate = negate;
  }

  get to() {
    return this;
  }

  get be() {
    return this;
  }

  get have() {
    return this;
  }

  get not() {
    return new PMAssert(this.value, !this.negate);
  }

  check(condition, message) {
    const passed = this.negate ? !condition : condition;
    if (!passed) throw new Error(message);
    return this;
  }

  equal(expected) {
    return this.check(
      this.value === expected,
      `Assertion failed: ${JSON.stringify(this.value)} !== ${JSON.stringify(expected)}`,
    );
  }

  deepEqual(expected) {
    return this.check(
      JSON.stringify(this.value) === JSON.stringify(expected),
      `Deep assertion failed: ${JSON.stringify(this.value)} !== ${JSON.stringify(expected)}`,
    );
  }

  match(regex) {
    return this.check(
      regex.test(String(this.value)),
      `Regex assertion failed: ${this.value} does not match ${regex}`,
    );
  }

  includes(substring) {
    return this.check(
      String(this.value).includes(substring),
      `Includes assertion failed: ${this.value} does not include ${substring}`,
    );
  }

  above(number) {
    return this.check(Number(this.value) > Number(number), `Assertion failed: ${this.value} is not above ${number}`);
  }

  below(number) {
    return this.check(Number(this.value) < Number(number), `Assertion failed: ${this.value} is not below ${number}`);
  }

  length(expected) {
    return this.check(
      this.value != null && this.value.length === expected,
      `Assertion failed: length ${this.value?.length} !== ${expected}`,
    );
  }

  property(name) {
    return this.check(
      this.value != null && Object.prototype.hasOwnProperty.call(this.value, name),
      `Assertion failed: missing property ${name}`,
    );
  }

  ok() {
    return this.check(Boolean(this.value), `Assertion failed: ${this.value} is not truthy`);
  }

  isArray() {
    return this.check(Array.isArray(this.value), `Assertion failed: ${this.value} is not an array`);
  }

  isObject() {
    return this.check(
      typeof this.value === 'object' && this.value !== null && !Array.isArray(this.value),
      `Assertion failed: ${this.value} is not an object`,
    );
  }
}

// Shared variable storage for step scripts
const stepVariables = new Map();

function createHeadersApi(headers = {}) {
  return {
    all() {
      return headers;
    },

    get(name) {
      const key = Object.keys(headers).find((h) => h.toLowerCase() === String(name).toLowerCase());
      return key ? headers[key] : undefined;
    },

    set(name, value) {
      const key = String(name);
      const existing = Object.keys(headers).find((h) => h.toLowerCase() === key.toLowerCase());
      headers[existing || key] = value == null ? '' : String(value);
    },

    remove(name) {
      const key = Object.keys(headers).find((h) => h.toLowerCase() === String(name).toLowerCase());
      if (key) delete headers[key];
    },

    has(name) {
      return this.get(name) !== undefined;
    },
  };
}

function createBodyApi(requestState) {
  return {
    get() {
      return requestState.body;
    },

    set(value) {
      requestState.body = value;
    },
  };
}

function createRequestApi(requestState = {}) {
  if (!requestState.headers) requestState.headers = {};
  const api = {
    headers: createHeadersApi(requestState.headers),
    body: createBodyApi(requestState),
  };

  Object.defineProperties(api, {
    url: {
      get: () => requestState.url,
      set: (value) => {
        requestState.url = value;
      },
    },
    method: {
      get: () => requestState.method,
      set: (value) => {
        requestState.method = value;
      },
    },
    data: {
      get: () => requestState.body,
      set: (value) => {
        requestState.body = value;
      },
    },
  });

  return api;
}

function createPmApi(stepEnv = {}, callbacks = {}, requestState = {}, response = {}) {
  const tests = [];
  const envApi = {
    get(name) {
      return stepEnv[name];
    },

    set(name, value) {
      stepEnv[name] = value;
    },

    unset(name) {
      delete stepEnv[name];
    },

    all() {
      return stepEnv;
    },
  };

  return {
    env: envApi,
    request: createRequestApi(requestState),
    response,

    // Variables
    setVar(name, value) {
      stepVariables.set(name, value);
    },

    getVar(name) {
      return stepVariables.get(name);
    },

    // Environment
    getEnv(name) {
      return envApi.get(name);
    },

    setEnv(name, value) {
      envApi.set(name, value);
    },

    // Assertions
    expect(value) {
      return new PMAssert(value);
    },

    // Postman-style named tests. Each callback is executed immediately; a
    // thrown assertion marks the test as failed but does not abort the script.
    test(name, callback) {
      const label = String(name || 'Test');
      try {
        if (typeof callback !== 'function') throw new Error('pm.test requires a callback');
        callback();
        tests.push({ name: label, passed: true, error: '' });
      } catch (e) {
        tests.push({ name: label, passed: false, error: e.message || String(e) });
      }
    },

    getTests() {
      return tests;
    },

    // Control flow
    skip() {
      throw new Error('__SKIP_REQUEST__');
    },

    abort(message = 'Aborted by script') {
      throw new Error('__ABORT_COLLECTION__:' + message);
    },

    // Request execution (callback-based)
    async runStep(stepId, data = {}) {
      if (!callbacks.runStep) {
        throw new Error('runStep is not available in this context');
      }
      return await callbacks.runStep(stepId, data);
    },

    async sendRequest(options) {
      if (!callbacks.sendRequest) {
        throw new Error('sendRequest is not available in this context');
      }
      return await callbacks.sendRequest(options);
    },

    async retryRequest() {
      if (!callbacks.retryRequest) {
        throw new Error('retryRequest is not available in this context');
      }
      return await callbacks.retryRequest();
    },

    // Logging (safe console output)
    log(...args) {
      if (callbacks.log) {
        callbacks.log(...args);
      }
    },
  };
}

function clearStepVariables() {
  stepVariables.clear();
}

module.exports = {
  createPmApi,
  createHeadersApi,
  createRequestApi,
  clearStepVariables,
  PMAssert,
};
