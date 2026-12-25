import { z } from 'zod';

// Zod speeds up parsing with generated code, which the browser's content security
// policy forbids. Without this setting each page with a form reports a blocked attempt.
if (typeof window !== 'undefined') z.config({ jitless: true });

export { z };
