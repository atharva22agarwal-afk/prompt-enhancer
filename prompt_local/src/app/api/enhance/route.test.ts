import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from './route';

vi.mock('ai', () => ({
  generateText: vi.fn(),
  streamText: vi.fn(),
}));

vi.mock('@ai-sdk/google', () => ({
  createGoogleGenerativeAI: vi.fn(() => vi.fn((model: string) => model)),
}));

describe('/api/enhance POST handler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GEMINI_API_KEY = 'test_gemini_key';
    process.env.FREELLMAPI_KEY = 'test_freellm_key';
    process.env.FREELLMAPI_URL = 'http://127.0.0.1:3001/v1/chat/completions';
  });

  it('rejects non-localhost host headers with 403', async () => {
    const req = new Request('http://example.com/api/enhance', {
      method: 'POST',
      headers: {
        host: 'evil.com',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ prompt: 'test' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.error).toBe('Forbidden');
  });

  it('rejects empty prompts with 400', async () => {
    const req = new Request('http://localhost:3005/api/enhance', {
      method: 'POST',
      headers: {
        host: 'localhost:3005',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ prompt: '   ' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBe('Missing prompt');
  });

  it('rejects prompts exceeding 4000 characters with 413', async () => {
    const longPrompt = 'a'.repeat(4001);
    const req = new Request('http://localhost:3005/api/enhance', {
      method: 'POST',
      headers: {
        host: 'localhost:3005',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ prompt: longPrompt }),
    });

    const res = await POST(req);
    expect(res.status).toBe(413);
    const data = await res.json();
    expect(data.error).toContain('Prompt too long');
  });

  it('returns 429 when rate limit is exceeded', async () => {
    // Send 25 rapid requests with unique IP to test rate limiting
    const ip = '10.0.0.99';
    let lastStatus = 200;

    for (let i = 0; i < 22; i++) {
      const req = new Request('http://localhost:3005/api/enhance', {
        method: 'POST',
        headers: {
          host: 'localhost:3005',
          'x-forwarded-for': ip,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ prompt: '' }), // fast path rejected or rate limited
      });
      const res = await POST(req);
      lastStatus = res.status;
    }

    expect(lastStatus).toBe(429);
  });

  it('falls back to FreeLLMAPI when Gemini throws', async () => {
    const { generateText } = await import('ai');
    vi.mocked(generateText).mockRejectedValue(new Error('Gemini quota exhausted'));

    // Mock global fetch for FreeLLMAPI router
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'Fallback enhanced prompt' } }],
      }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    const req = new Request('http://localhost:3005/api/enhance', {
      method: 'POST',
      headers: {
        host: 'localhost:3005',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ prompt: 'Write a python script' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.result).toBe('Fallback enhanced prompt');
    expect(data.provider).toBe('freellmapi');
    expect(data.degraded).toBe(true);
  });

  it('supports streaming response when stream is true', async () => {
    const { streamText } = await import('ai');
    vi.mocked(streamText).mockReturnValue({
      toTextStreamResponse: vi.fn(() =>
        new Response('Streamed enhancement chunk', {
          headers: {
            'x-provider': 'gemini-flash-lite-latest',
            'x-posture': 'razor',
          },
        }),
      ),
    } as unknown as ReturnType<typeof streamText>);

    const req = new Request('http://localhost:3005/api/enhance', {
      method: 'POST',
      headers: {
        host: 'localhost:3005',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ prompt: 'Create an api', posture: 'razor', stream: true }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-posture')).toBe('razor');
    const text = await res.text();
    expect(text).toBe('Streamed enhancement chunk');
  });
});
