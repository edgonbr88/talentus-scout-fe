import { provideServerRendering } from '@angular/ssr';
import { mergeApplicationConfig, ApplicationConfig } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { serverUrlInterceptor } from './core/interceptors/server-url.interceptor';
import { appConfig } from './app.config';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(),
    provideHttpClient(withInterceptors([serverUrlInterceptor]))
  ]
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
