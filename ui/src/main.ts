import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { listenForInstall } from './app/own-app';
import { announcePlace } from './app/portal-bridge';

announcePlace();
listenForInstall();
bootstrapApplication(App, appConfig).catch((err) => console.error(err));
