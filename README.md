# CANN.ON.AI Services

TypeScript service layer for AI provider management and tool orchestration.

## Services

| Service | Description |
|---------|-------------|
| `geminiService.ts` | Google Gemini API integration |
| `providerManager.ts` | Multi-provider AI management |
| `storageService.ts` | Data persistence layer |
| `toolBridge.ts` | Tool-to-AI bridge interface |
| `toolRegistry.ts` | Tool registration system |
| `toolRouter.ts` | Tool routing/dispatch |

## Tech Stack

- TypeScript
- Google Gemini API
- Modular service architecture

## Usage

```typescript
import { geminiService } from './services/geminiService';
import { providerManager } from './services/providerManager';

// Initialize provider
const provider = providerManager.getProvider('gemini');

// Generate content
const response = await geminiService.generate(prompt);
```

## Architecture

```
┌─────────────────┐
│   toolRouter    │
└────────┬────────┘
         │
    ┌────┴────┐
    ▼         ▼
┌────────┐ ┌─────────┐
│toolBridge│ │toolRegistry│
└────┬───┘ └────┬────┘
     │          │
     └────┬─────┘
          ▼
   ┌──────────────┐
   │ providerManager│
   └──────┬───────┘
          ▼
    ┌──────────┐
    │ geminiService│
    └──────────┘
```

## License

Copyright (c) CANN.ON.AI
