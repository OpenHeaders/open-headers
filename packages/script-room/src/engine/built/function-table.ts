// biome-ignore-all format: written by the engine's build, one line a function
/**
 * The script engine's function table — every function the engine's C
 * side gives the host, each called through the built file's own export.
 *
 * WRITTEN BY THE ENGINE'S BUILD (`scripts/build-script-engine.mjs`) from
 * the C side, with the WebAssembly file and its loader, and recorded
 * with them in `./build-record.json`. Never edited by hand: the three
 * agree because one build made them.
 */

import type { QuickJSEmscriptenModule, QuickJSFFI } from '@jitl/quickjs-ffi-types';

export class EngineFunctionTable implements QuickJSFFI {
  /** This build is the plain release build. */
  readonly DEBUG = false;
  readonly QTS_Throw: QuickJSFFI['QTS_Throw'];
  readonly QTS_NewError: QuickJSFFI['QTS_NewError'];
  readonly QTS_RuntimeSetMemoryLimit: QuickJSFFI['QTS_RuntimeSetMemoryLimit'];
  readonly QTS_RuntimeComputeMemoryUsage: QuickJSFFI['QTS_RuntimeComputeMemoryUsage'];
  readonly QTS_RuntimeDumpMemoryUsage: QuickJSFFI['QTS_RuntimeDumpMemoryUsage'];
  readonly QTS_RecoverableLeakCheck: QuickJSFFI['QTS_RecoverableLeakCheck'];
  readonly QTS_BuildIsSanitizeLeak: QuickJSFFI['QTS_BuildIsSanitizeLeak'];
  readonly QTS_RuntimeSetMaxStackSize: QuickJSFFI['QTS_RuntimeSetMaxStackSize'];
  readonly QTS_GetUndefined: QuickJSFFI['QTS_GetUndefined'];
  readonly QTS_GetNull: QuickJSFFI['QTS_GetNull'];
  readonly QTS_GetFalse: QuickJSFFI['QTS_GetFalse'];
  readonly QTS_GetTrue: QuickJSFFI['QTS_GetTrue'];
  readonly QTS_NewHostRef: QuickJSFFI['QTS_NewHostRef'];
  readonly QTS_GetHostRefId: QuickJSFFI['QTS_GetHostRefId'];
  readonly QTS_NewRuntime: QuickJSFFI['QTS_NewRuntime'];
  readonly QTS_FreeRuntime: QuickJSFFI['QTS_FreeRuntime'];
  readonly QTS_NewContext: QuickJSFFI['QTS_NewContext'];
  readonly QTS_FreeContext: QuickJSFFI['QTS_FreeContext'];
  readonly QTS_FreeValuePointer: QuickJSFFI['QTS_FreeValuePointer'];
  readonly QTS_FreeValuePointerRuntime: QuickJSFFI['QTS_FreeValuePointerRuntime'];
  readonly QTS_FreeVoidPointer: QuickJSFFI['QTS_FreeVoidPointer'];
  readonly QTS_FreeCString: QuickJSFFI['QTS_FreeCString'];
  readonly QTS_DupValuePointer: QuickJSFFI['QTS_DupValuePointer'];
  readonly QTS_NewObject: QuickJSFFI['QTS_NewObject'];
  readonly QTS_NewObjectProto: QuickJSFFI['QTS_NewObjectProto'];
  readonly QTS_NewArray: QuickJSFFI['QTS_NewArray'];
  readonly QTS_NewArrayBuffer: QuickJSFFI['QTS_NewArrayBuffer'];
  readonly QTS_NewFloat64: QuickJSFFI['QTS_NewFloat64'];
  readonly QTS_GetFloat64: QuickJSFFI['QTS_GetFloat64'];
  readonly QTS_NewString: QuickJSFFI['QTS_NewString'];
  readonly QTS_GetString: QuickJSFFI['QTS_GetString'];
  readonly QTS_GetArrayBuffer: QuickJSFFI['QTS_GetArrayBuffer'];
  readonly QTS_GetArrayBufferLength: QuickJSFFI['QTS_GetArrayBufferLength'];
  readonly QTS_NewSymbol: QuickJSFFI['QTS_NewSymbol'];
  readonly QTS_GetSymbolDescriptionOrKey: QuickJSFFI['QTS_GetSymbolDescriptionOrKey'];
  readonly QTS_IsGlobalSymbol: QuickJSFFI['QTS_IsGlobalSymbol'];
  readonly QTS_IsJobPending: QuickJSFFI['QTS_IsJobPending'];
  readonly QTS_ExecutePendingJob: QuickJSFFI['QTS_ExecutePendingJob'];
  readonly QTS_GetProp: QuickJSFFI['QTS_GetProp'];
  readonly QTS_GetPropNumber: QuickJSFFI['QTS_GetPropNumber'];
  readonly QTS_SetProp: QuickJSFFI['QTS_SetProp'];
  readonly QTS_DefineProp: QuickJSFFI['QTS_DefineProp'];
  readonly QTS_GetOwnPropertyNames: QuickJSFFI['QTS_GetOwnPropertyNames'];
  readonly QTS_Call: QuickJSFFI['QTS_Call'];
  readonly QTS_ResolveException: QuickJSFFI['QTS_ResolveException'];
  readonly QTS_Dump: QuickJSFFI['QTS_Dump'];
  readonly QTS_Eval: QuickJSFFI['QTS_Eval'];
  readonly QTS_GetModuleNamespace: QuickJSFFI['QTS_GetModuleNamespace'];
  readonly QTS_Typeof: QuickJSFFI['QTS_Typeof'];
  readonly QTS_GetLength: QuickJSFFI['QTS_GetLength'];
  readonly QTS_IsEqual: QuickJSFFI['QTS_IsEqual'];
  readonly QTS_GetGlobalObject: QuickJSFFI['QTS_GetGlobalObject'];
  readonly QTS_NewPromiseCapability: QuickJSFFI['QTS_NewPromiseCapability'];
  readonly QTS_PromiseState: QuickJSFFI['QTS_PromiseState'];
  readonly QTS_PromiseResult: QuickJSFFI['QTS_PromiseResult'];
  readonly QTS_TestStringArg: QuickJSFFI['QTS_TestStringArg'];
  readonly QTS_GetDebugLogEnabled: QuickJSFFI['QTS_GetDebugLogEnabled'];
  readonly QTS_SetDebugLogEnabled: QuickJSFFI['QTS_SetDebugLogEnabled'];
  readonly QTS_BuildIsDebug: QuickJSFFI['QTS_BuildIsDebug'];
  readonly QTS_BuildIsAsyncify: QuickJSFFI['QTS_BuildIsAsyncify'];
  readonly QTS_NewFunction: QuickJSFFI['QTS_NewFunction'];
  readonly QTS_ArgvGetJSValueConstPointer: QuickJSFFI['QTS_ArgvGetJSValueConstPointer'];
  readonly QTS_RuntimeEnableInterruptHandler: QuickJSFFI['QTS_RuntimeEnableInterruptHandler'];
  readonly QTS_RuntimeDisableInterruptHandler: QuickJSFFI['QTS_RuntimeDisableInterruptHandler'];
  readonly QTS_RuntimeEnableModuleLoader: QuickJSFFI['QTS_RuntimeEnableModuleLoader'];
  readonly QTS_RuntimeDisableModuleLoader: QuickJSFFI['QTS_RuntimeDisableModuleLoader'];
  readonly QTS_bjson_encode: QuickJSFFI['QTS_bjson_encode'];
  readonly QTS_bjson_decode: QuickJSFFI['QTS_bjson_decode'];

  constructor(module: QuickJSEmscriptenModule) {
    this.QTS_Throw = module.cwrap('QTS_Throw', 'number', ['number', 'number']);
    this.QTS_NewError = module.cwrap('QTS_NewError', 'number', ['number']);
    this.QTS_RuntimeSetMemoryLimit = module.cwrap('QTS_RuntimeSetMemoryLimit', null, ['number', 'number']);
    this.QTS_RuntimeComputeMemoryUsage = module.cwrap('QTS_RuntimeComputeMemoryUsage', 'number', ['number', 'number']);
    this.QTS_RuntimeDumpMemoryUsage = module.cwrap('QTS_RuntimeDumpMemoryUsage', 'number', ['number']);
    this.QTS_RecoverableLeakCheck = module.cwrap('QTS_RecoverableLeakCheck', 'number', []);
    this.QTS_BuildIsSanitizeLeak = module.cwrap('QTS_BuildIsSanitizeLeak', 'number', []);
    this.QTS_RuntimeSetMaxStackSize = module.cwrap('QTS_RuntimeSetMaxStackSize', null, ['number', 'number']);
    this.QTS_GetUndefined = module.cwrap('QTS_GetUndefined', 'number', []);
    this.QTS_GetNull = module.cwrap('QTS_GetNull', 'number', []);
    this.QTS_GetFalse = module.cwrap('QTS_GetFalse', 'number', []);
    this.QTS_GetTrue = module.cwrap('QTS_GetTrue', 'number', []);
    this.QTS_NewHostRef = module.cwrap('QTS_NewHostRef', 'number', ['number', 'number']);
    this.QTS_GetHostRefId = module.cwrap('QTS_GetHostRefId', 'number', ['number']);
    this.QTS_NewRuntime = module.cwrap('QTS_NewRuntime', 'number', []);
    this.QTS_FreeRuntime = module.cwrap('QTS_FreeRuntime', null, ['number']);
    this.QTS_NewContext = module.cwrap('QTS_NewContext', 'number', ['number', 'number']);
    this.QTS_FreeContext = module.cwrap('QTS_FreeContext', null, ['number']);
    this.QTS_FreeValuePointer = module.cwrap('QTS_FreeValuePointer', null, ['number', 'number']);
    this.QTS_FreeValuePointerRuntime = module.cwrap('QTS_FreeValuePointerRuntime', null, ['number', 'number']);
    this.QTS_FreeVoidPointer = module.cwrap('QTS_FreeVoidPointer', null, ['number', 'number']);
    this.QTS_FreeCString = module.cwrap('QTS_FreeCString', null, ['number', 'number']);
    this.QTS_DupValuePointer = module.cwrap('QTS_DupValuePointer', 'number', ['number', 'number']);
    this.QTS_NewObject = module.cwrap('QTS_NewObject', 'number', ['number']);
    this.QTS_NewObjectProto = module.cwrap('QTS_NewObjectProto', 'number', ['number', 'number']);
    this.QTS_NewArray = module.cwrap('QTS_NewArray', 'number', ['number']);
    this.QTS_NewArrayBuffer = module.cwrap('QTS_NewArrayBuffer', 'number', ['number', 'number', 'number']);
    this.QTS_NewFloat64 = module.cwrap('QTS_NewFloat64', 'number', ['number', 'number']);
    this.QTS_GetFloat64 = module.cwrap('QTS_GetFloat64', 'number', ['number', 'number']);
    this.QTS_NewString = module.cwrap('QTS_NewString', 'number', ['number', 'number']);
    this.QTS_GetString = module.cwrap('QTS_GetString', 'number', ['number', 'number']);
    this.QTS_GetArrayBuffer = module.cwrap('QTS_GetArrayBuffer', 'number', ['number', 'number']);
    this.QTS_GetArrayBufferLength = module.cwrap('QTS_GetArrayBufferLength', 'number', ['number', 'number']);
    this.QTS_NewSymbol = module.cwrap('QTS_NewSymbol', 'number', ['number', 'number', 'number']);
    this.QTS_GetSymbolDescriptionOrKey = module.cwrap('QTS_GetSymbolDescriptionOrKey', 'number', ['number', 'number']);
    this.QTS_IsGlobalSymbol = module.cwrap('QTS_IsGlobalSymbol', 'number', ['number', 'number']);
    this.QTS_IsJobPending = module.cwrap('QTS_IsJobPending', 'number', ['number']);
    this.QTS_ExecutePendingJob = module.cwrap('QTS_ExecutePendingJob', 'number', ['number', 'number', 'number']);
    this.QTS_GetProp = module.cwrap('QTS_GetProp', 'number', ['number', 'number', 'number']);
    this.QTS_GetPropNumber = module.cwrap('QTS_GetPropNumber', 'number', ['number', 'number', 'number']);
    this.QTS_SetProp = module.cwrap('QTS_SetProp', null, ['number', 'number', 'number', 'number']);
    this.QTS_DefineProp = module.cwrap('QTS_DefineProp', null, ['number', 'number', 'number', 'number', 'number', 'number', 'boolean', 'boolean', 'boolean']);
    this.QTS_GetOwnPropertyNames = module.cwrap('QTS_GetOwnPropertyNames', 'number', ['number', 'number', 'number', 'number', 'number']);
    this.QTS_Call = module.cwrap('QTS_Call', 'number', ['number', 'number', 'number', 'number', 'number']);
    this.QTS_ResolveException = module.cwrap('QTS_ResolveException', 'number', ['number', 'number']);
    this.QTS_Dump = module.cwrap('QTS_Dump', 'number', ['number', 'number']);
    this.QTS_Eval = module.cwrap('QTS_Eval', 'number', ['number', 'number', 'number', 'string', 'number', 'number']);
    this.QTS_GetModuleNamespace = module.cwrap('QTS_GetModuleNamespace', 'number', ['number', 'number']);
    this.QTS_Typeof = module.cwrap('QTS_Typeof', 'number', ['number', 'number']);
    this.QTS_GetLength = module.cwrap('QTS_GetLength', 'number', ['number', 'number', 'number']);
    this.QTS_IsEqual = module.cwrap('QTS_IsEqual', 'number', ['number', 'number', 'number', 'number']);
    this.QTS_GetGlobalObject = module.cwrap('QTS_GetGlobalObject', 'number', ['number']);
    this.QTS_NewPromiseCapability = module.cwrap('QTS_NewPromiseCapability', 'number', ['number', 'number']);
    this.QTS_PromiseState = module.cwrap('QTS_PromiseState', 'number', ['number', 'number']);
    this.QTS_PromiseResult = module.cwrap('QTS_PromiseResult', 'number', ['number', 'number']);
    this.QTS_TestStringArg = module.cwrap('QTS_TestStringArg', null, ['string']);
    this.QTS_GetDebugLogEnabled = module.cwrap('QTS_GetDebugLogEnabled', 'number', ['number']);
    this.QTS_SetDebugLogEnabled = module.cwrap('QTS_SetDebugLogEnabled', null, ['number', 'number']);
    this.QTS_BuildIsDebug = module.cwrap('QTS_BuildIsDebug', 'number', []);
    this.QTS_BuildIsAsyncify = module.cwrap('QTS_BuildIsAsyncify', 'number', []);
    this.QTS_NewFunction = module.cwrap('QTS_NewFunction', 'number', ['number', 'string', 'number', 'boolean', 'number']);
    this.QTS_ArgvGetJSValueConstPointer = module.cwrap('QTS_ArgvGetJSValueConstPointer', 'number', ['number', 'number']);
    this.QTS_RuntimeEnableInterruptHandler = module.cwrap('QTS_RuntimeEnableInterruptHandler', null, ['number']);
    this.QTS_RuntimeDisableInterruptHandler = module.cwrap('QTS_RuntimeDisableInterruptHandler', null, ['number']);
    this.QTS_RuntimeEnableModuleLoader = module.cwrap('QTS_RuntimeEnableModuleLoader', null, ['number', 'number']);
    this.QTS_RuntimeDisableModuleLoader = module.cwrap('QTS_RuntimeDisableModuleLoader', null, ['number']);
    this.QTS_bjson_encode = module.cwrap('QTS_bjson_encode', 'number', ['number', 'number']);
    this.QTS_bjson_decode = module.cwrap('QTS_bjson_decode', 'number', ['number', 'number']);
  }
}
