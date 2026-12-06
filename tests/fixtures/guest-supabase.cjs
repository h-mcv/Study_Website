module.exports = `
  const empty = {
    select: () => empty, eq: () => empty, in: () => empty, not: () => empty,
    order: () => empty, limit: () => empty, gte: () => empty, is: () => empty,
    maybeSingle: async () => ({ data: null, error: null }),
    then: (...args) => Promise.resolve({ data: [], error: null, count: 0 }).then(...args)
  };
  window.supabase = { createClient: () => ({
    from: () => empty,
    auth: {
      onAuthStateChange: callback => {
        queueMicrotask(() => callback('INITIAL_SESSION', null));
        return { data: { subscription: { unsubscribe() {} } } };
      }
    },
    rpc: async () => ({ data: null, error: null })
  }) };
`;
