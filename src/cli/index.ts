/**
 * The "newsman" command line tool as a class, for a program that wants to run it itself (a
 * framework console, a test). People run the "newsman" command the package installs.
 *
 *     import { Application } from '@newsman/newsman-sdk/cli';
 *
 *     process.exitCode = await new Application().run(process.argv.slice(2));
 */
export { Application, TOKEN_SOURCE, type ApplicationOptions } from './app.ts';
export { ConfigurationError, ExitCode, RefusedError, UsageError } from './exit-code.ts';
export type { TextSink } from './output.ts';
export { ProfileStore, type Profile } from './profiles.ts';
export { StreamSource, textSource, type InputStream, type TextSource } from './stdin.ts';
