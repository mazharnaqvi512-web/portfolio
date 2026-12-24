import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { API_BASE_URL } from '../../../core/config/api-config';
import { AiAssistantService } from '../services/ai-assistant.service';
import { ApiAiProvider } from './api-ai-provider';
import { MockAiProvider } from './mock-ai-provider';

/** Like the app: nothing registers AI_PROVIDER, so AiAssistantService picks one itself. */
function providerChosenFor(apiBaseUrl: string): unknown {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: apiBaseUrl },
    ],
  });
  return TestBed.inject(AiAssistantService)['provider'];
}

describe('selectAiProvider (the provider AiAssistantService falls back to)', () => {
  it('uses the canned-answer mock when no backend is configured', () => {
    expect(providerChosenFor('')).toBeInstanceOf(MockAiProvider);
  });

  it('uses the backend assistant once a backend is configured', () => {
    expect(providerChosenFor('http://api.test')).toBeInstanceOf(ApiAiProvider);
  });
});
