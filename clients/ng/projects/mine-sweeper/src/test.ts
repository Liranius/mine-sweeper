// This file is required by karma.conf.js and loads recursively all the .spec and framework files

import 'zone.js/dist/zone-testing';
// tslint:disable-next-line:ordered-imports
import { getTestBed } from '@angular/core/testing';
import { platformBrowserDynamicTesting, BrowserDynamicTestingModule } from '@angular/platform-browser-dynamic/testing';

declare const require: {
  context(
    path: string,
    deep?: boolean,
    filter?: RegExp
  ): {
    keys(): string[];
    <T>(id: string): T;
  };
};

// First, initialize the Angular testing environment.
getTestBed().initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());
// Then we find all the tests.
const appSpecs = require.context('./', true, /\.spec\.ts$/);
const sharedSpecs = require.context('../../../shared', true, /\.spec\.ts$/);
appSpecs.keys().forEach(appSpecs);
sharedSpecs.keys().forEach(sharedSpecs);
