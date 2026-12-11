import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { createApiConfig, setAxiosBaseURL } from '@/utils/apiConfig'
import {
  Request,
  service,
  setApiConfigRef,
  cancelAllPendingRequests,
  type RequestConfig,
} from '@/utils/request'
import { createPinia, setActivePinia } from 'pinia'
import { activateCloudLink, cloudLinkFailureMessage, getCloudLink } from '@/api/cloudBinding'
import { triggerInstSync } from '@/api/systemConfig'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  operation: { busy: false, generation: 0 },
  global: { loading: false },
  user: {
    token: 'access-token',
    refreshUserToken: vi.fn(),
    clearUserData: vi.fn(),
  },
}))

vi.mock('@tauri-apps/plugin-http', () => ({ fetch: mocks.fetch }))
vi.mock('@/stores/user', () => ({ useUserStore: () => mocks.user }))
vi.mock('@/stores/global', () => ({ useGlobalStore: () => mocks.global }))
vi.mock('@/stores/configOperation', () => ({ useConfigOperationStore: () => mocks.operation }))
vi.mock('@/utils/secureStore', () => ({
  setItem: vi.fn(),
  getItem: vi.fn(),
  removeItem: vi.fn(),
}))
vi.mock('@/utils/downloadSave', () => ({ saveBytesWithPreferredPath: vi.fn() }))
vi.mock('@/utils/navigation', () => ({ goToLogin: vi.fn() }))
vi.mock('element-plus', () => ({
  ElMessage: { error: vi.fn(), warning: vi.fn(), success: vi.fn() },
}))

const routes = [
  ['/api/v1/auth/me', 6005, '/api/v1/auth/me'],
  ['/comApi/api/channels', 6001, '/api/channels'],
  ['/modApi/api/instances', 6002, '/api/instances'],
  ['/ruleApi/api/rules', 6002, '/api/rules'],
  ['/hisApi/history', 6004, '/hisApi/history'],
  ['/netApi/mqtt/config', 6006, '/netApi/mqtt/config'],
  ['/alarmApi/rules', 6007, '/alarmApi/rules'],
] as const

const response = (status = 200) => new Response(
  JSON.stringify({ success: status === 200, data: [] }),
  { status, headers: { 'Content-Type': 'application/json' } },
)

const assertRequest = (url: string, options: RequestInit, port: number, path: string, token: string) => {
  const destination = new URL(url)
  expect(destination.origin).toBe(`http://192.0.2.10:${port}`)
  expect(destination.pathname).toBe(path)
  const headers = new Headers(options.headers)
  expect(headers.get('Authorization')).toBe(`Bearer ${token}`)
  expect(headers.has('X-Voltage-Audit-User-Id')).toBe(false)
  expect(headers.has('X-Voltage-Audit-Username')).toBe(false)
  // 规则 vitest/expect-expect 无法识别 helper 内的断言，这里显式返回 true 供调用方断言
  return true
}

describe('direct service requests', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    mocks.operation.busy = false
    mocks.operation.generation = 0
    vi.clearAllMocks()
    for (const method of ['log', 'error', 'warn', 'groupCollapsed', 'groupEnd'] as const) {
      vi.spyOn(console, method).mockImplementation(() => {})
    }
    mocks.user.token = 'access-token'
    mocks.fetch.mockReset().mockImplementation(async () => response())
    mocks.user.refreshUserToken.mockReset()
    await setAxiosBaseURL(createApiConfig('192.0.2.10'))
  })

  afterEach(() => {
    vi.useRealTimers()
    setApiConfigRef(null)
    service.defaults.baseURL = ''
    vi.restoreAllMocks()
  })

  it.each(routes)('routes %s with the authenticated identity', async (path, port, targetPath) => {
    await Request.get(path, undefined, { skipGlobalLoading: true })
    const [url, options] = mocks.fetch.mock.calls[0]
    expect(assertRequest(url, options, port, targetPath, 'access-token')).toBe(true)
  })

  it('looks up activation without query parameters and preserves the SN as a string', async () => {
    const config = { url: 'https://cloud.example.test', key: '', status: false, device_sn: '00098888' }
    mocks.fetch.mockResolvedValueOnce(Response.json({ success: true, data: config }))
    await expect(getCloudLink()).resolves.toEqual(config)
    const [url, options] = mocks.fetch.mock.calls[0]
    assertRequest(url, options, 6005, '/api/v1/cloud-link', 'access-token')
    expect(new URL(url).search).toBe('')
    expect(options.method).toBe('GET')
  })

  it('submits activation to the gateway and keeps credentials out of transport logs', async () => {
    const payload = { url: 'http://cloud.example.test', key: 'ABCD1234567890123456789WXYZ' }
    const config = { ...payload, key: 'ABCD' + '*'.repeat(19) + 'WXYZ', status: true, device_sn: '00098888' }
    const message = 'Device activation failed: Activation code is disabled'
    mocks.fetch
      .mockResolvedValueOnce(Response.json({ success: true, data: config }))
      .mockResolvedValueOnce(Response.json({ success: false, error: { code: 502, message } }, { status: 502 }))
    await expect(activateCloudLink(payload)).resolves.toEqual(config)
    const [url, options] = mocks.fetch.mock.calls[0]
    assertRequest(url, options, 6005, '/api/v1/cloud-link/activate', 'access-token')
    expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual(payload)
    await expect(activateCloudLink(payload).catch((error) => cloudLinkFailureMessage(error, 'activation')))
      .resolves.toBe(message)
    expect(JSON.stringify([
      ...vi.mocked(console.log).mock.calls,
      ...vi.mocked(console.error).mock.calls,
    ])).not.toContain(payload.key)
  })

  it('ends the activation wait after 20 seconds and reports an unconfirmed result', async () => {
    vi.useFakeTimers()
    mocks.fetch.mockReturnValueOnce(new Promise(() => {}))
    const activation = activateCloudLink({}).catch((error) => cloudLinkFailureMessage(error, 'activation'))
    await vi.advanceTimersByTimeAsync(19_999)
    expect(mocks.fetch.mock.calls[0][1].signal.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await expect(activation).resolves.toBe('Activation result not confirmed. You can retry with the same key.')
    expect(mocks.fetch.mock.calls[0][1].signal.aborted).toBe(true)
  })

  it('sends a bodyless device sync and requires HTTP 200 with boolean success', async () => {
    const response = { success: true, data: { msgId: '1795065834421' } }
    mocks.fetch.mockResolvedValueOnce(Response.json(response))
    await expect(triggerInstSync()).resolves.toEqual(response)
    const [url, options] = mocks.fetch.mock.calls[0]
    assertRequest(url, options, 6006, '/netApi/inst-sync', 'access-token')
    expect(options.method).toBe('POST')
    expect(options.body).toBeUndefined()
    mocks.fetch.mockResolvedValueOnce(Response.json(response, { status: 201 }))
    await expect(triggerInstSync()).rejects.toMatchObject({ response: { status: 201 } })
    mocks.fetch.mockResolvedValueOnce(Response.json({ success: 'true' }))
    await expect(triggerInstSync()).rejects.toMatchObject({ response: { status: 200 } })
  })

  it.each([409, 503])('shows the top-level device sync failure for HTTP %s', async (status) => {
    const message = status === 409 ? 'Activate the device first.' : 'Unable to verify activation.'
    mocks.fetch.mockResolvedValueOnce(Response.json({ success: false, message }, { status }))
    await expect(triggerInstSync().catch((error) => cloudLinkFailureMessage(error, 'sync')))
      .resolves.toBe(message)
  })

  it('reports a lost device sync response as unconfirmed', async () => {
    mocks.fetch.mockRejectedValueOnce(new Error('connection lost'))
    await expect(triggerInstSync().catch((error) => cloudLinkFailureMessage(error, 'sync')))
      .resolves.toBe('Sync result not confirmed.')
  })

  it.each([200, 500])('keeps user management credentials out of transport logs on HTTP %s', async (status) => {
    const passwordDigest = 'test-password-digest'
    const path = '/api/v1/auth/users/7'
    mocks.fetch.mockImplementationOnce(async () => response(status))

    const put = Request.put(path, { password: passwordDigest })
    // 用 allSettled 取代条件分支里的 expect，避免 vitest/no-conditional-expect
    const [result] = await Promise.allSettled([put])
    expect(result.status).toBe(status === 200 ? 'fulfilled' : 'rejected')

    expect(mocks.fetch.mock.calls[0][1].body).toContain(passwordDigest)
    const logs = JSON.stringify([
      ...vi.mocked(console.log).mock.calls,
      ...vi.mocked(console.error).mock.calls,
    ])
    expect(logs).toContain(path)
    expect(logs).not.toContain(passwordDigest)
    expect(logs).not.toContain(mocks.user.token)
  })

  it('routes alarms to 6007 when a saved configuration predates alarmApiURL', async () => {
    const saved = createApiConfig('192.0.2.10')
    delete saved.alarmApiURL
    await setAxiosBaseURL(saved)
    await Request.get('/alarmApi/rules/7', { channel_id: 12 }, { skipGlobalLoading: true })
    const [url, options] = mocks.fetch.mock.calls[0]
    assertRequest(url, options, 6007, '/alarmApi/rules/7', 'access-token')
    expect(new URL(url).searchParams.get('channel_id')).toBe('12')
  })

  it('uses an explicitly configured alarm service address', async () => {
    await setAxiosBaseURL({
      ...createApiConfig('192.0.2.10'),
      alarmApiURL: 'http://192.0.2.20:16007',
    })
    await Request.get('/alarmApi/rules', undefined, { skipGlobalLoading: true })
    expect(new URL(mocks.fetch.mock.calls[0][0]).origin).toBe('http://192.0.2.20:16007')
  })

  it.each(['get', 'post', 'put', 'patch', 'delete'])('authenticates alarm %s requests', async (method) => {
    await service.request({
      url: '/alarmApi/rules/7', method, skipGlobalLoading: true,
    })
    const [url, options] = mocks.fetch.mock.calls[0]
    assertRequest(url, options, 6007, '/alarmApi/rules/7', 'access-token')
    expect(options.method).toBe(method.toUpperCase())
  })

  it.each(routes)('retries %s on the same service after token refresh', async (path, port, targetPath) => {
    mocks.fetch.mockReset()
      .mockImplementationOnce(async () => response(401))
      .mockImplementationOnce(async () => response())
    mocks.user.refreshUserToken.mockImplementation(async () => {
      mocks.user.token = 'refreshed-token'
      return { success: true }
    })
    await Request.get(path, undefined, { skipGlobalLoading: true })
    expect(mocks.user.refreshUserToken).toHaveBeenCalledTimes(1)
    expect(mocks.fetch).toHaveBeenCalledTimes(2)
    const [url, options] = mocks.fetch.mock.calls[1]
    assertRequest(url, options, port, targetPath, 'refreshed-token')
    expect(mocks.user.clearUserData).not.toHaveBeenCalled()
  })

  it.each([
    [200, { success: true }, true],
    [200, { success: 'true', code: 200 }, false],
    [200, { success: false, code: 200 }, false],
    [201, { success: true }, false],
    [503, { success: true }, false],
  ])('requires the exact final configuration contract (%s, %j)', async (status, body, accepted) => {
    mocks.fetch.mockImplementation(async () => new Response(JSON.stringify(body), { status }));
    const request = Request.post('/api/v1/config/restart-services', {}, {
      requireConfigSuccess: true, showErrorMessage: false, skipGlobalLoading: true,
    });
    // 用 settle 结果断言，避免条件分支内调用 expect
    const [result] = await Promise.allSettled([request])
    expect(result.status).toBe(accepted ? 'fulfilled' : 'rejected')
    expect(accepted ? (result as PromiseFulfilledResult<unknown>).value : undefined).toEqual(
      accepted ? body : undefined,
    )
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  })

  it('preserves the full 503 failure and rollback body', async () => {
    const body = { success: false, error: { code: 'CONFIG_SERVICE_RESTART_FAILED', details: { rollback: { succeeded: true } } } };
    mocks.fetch.mockImplementation(async () => new Response(JSON.stringify(body), { status: 503 }));
    await expect(Request.post('/api/v1/config/versions/v1/restore', {}, {
      requireConfigSuccess: true, showErrorMessage: false, skipGlobalLoading: true,
    })).rejects.toMatchObject({ response: { status: 503, data: body } });
  })

  it('does not replay a configuration mutation after 401', async () => {
    mocks.fetch.mockImplementation(async () => response(401));
    await expect(Request.post('/api/v1/config/restart-services', {}, {
      requireConfigSuccess: true, showErrorMessage: false, skipGlobalLoading: true,
    })).rejects.toMatchObject({ response: { status: 401 } });
    expect(mocks.user.refreshUserToken).not.toHaveBeenCalled();
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  })

  it('does not fallback and resend a configuration ZIP', async () => {
    mocks.fetch.mockRejectedValue(new Error('Invalid array length'));
    const nativeFetch = vi.spyOn(globalThis, 'fetch');
    await expect(Request.upload('/api/v1/config/import', new File(['zip'], 'config.zip'), {}, {
      requireConfigSuccess: true, showErrorMessage: false, skipGlobalLoading: true,
    })).rejects.toThrow('Invalid array length');
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(nativeFetch).not.toHaveBeenCalled();
  })

  it('bounds the full response wait even if the transport ignores abort', async () => {
    vi.useFakeTimers();
    mocks.fetch.mockImplementation(async () => new Promise(() => {}));
    const request = Request.post('/api/v1/config/restart-services', {}, {
      requireConfigSuccess: true, showErrorMessage: false, skipGlobalLoading: true, timeout: 180000,
    });
    // 延迟断言：先建 Promise 再推进时序，最后 await，故关闭 valid-expect
    // eslint-disable-next-line vitest/valid-expect
    const rejected = expect(request).rejects.toMatchObject({ code: 'ECONNABORTED' });
    await vi.advanceTimersByTimeAsync(179999);
    expect(mocks.fetch.mock.calls[0][1].signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await rejected;
    expect(mocks.fetch.mock.calls[0][1].signal.aborted).toBe(true);
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  })

  it('pauses background requests without sending them or showing an error', async () => {
    mocks.operation.busy = true;
    await expect(Request.get('/api/v1/config/current')).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    expect(mocks.fetch).not.toHaveBeenCalled();
  })

  it('does not clear login when an in-flight ordinary request returns 401 during a config operation', async () => {
    let finish!: (value: Response) => void;
    mocks.fetch.mockImplementation(() => new Promise<Response>((resolve) => { finish = resolve }));
    const request = Request.get('/api/v1/config/current');
    // 延迟断言：先建 Promise 再推进时序，最后 await，故关闭 valid-expect
    // eslint-disable-next-line vitest/valid-expect
    const rejected = expect(request).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    await vi.waitFor(() => expect(mocks.fetch).toHaveBeenCalledTimes(1));
    mocks.operation.busy = true;
    finish(response(401));
    await rejected;
    expect(mocks.user.clearUserData).not.toHaveBeenCalled();
    expect(mocks.user.refreshUserToken).not.toHaveBeenCalled();
  })

  it('keeps login when a refresh started before the configuration operation fails afterwards', async () => {
    mocks.fetch.mockImplementation(async () => response(401));
    let finishRefresh!: (value: any) => void;
    mocks.user.refreshUserToken.mockImplementation(() => new Promise((resolve) => { finishRefresh = resolve }));
    const request = Request.get('/api/v1/config/current');
    // 延迟断言：先建 Promise 再推进时序，最后 await，故关闭 valid-expect
    // eslint-disable-next-line vitest/valid-expect
    const rejected = expect(request).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    await vi.waitFor(() => expect(mocks.user.refreshUserToken).toHaveBeenCalledTimes(1));
    mocks.operation.busy = true;
    finishRefresh({ success: false });
    await rejected;
    expect(mocks.user.clearUserData).not.toHaveBeenCalled();
  })

  it('discards old ordinary responses even after the config operation has completed', async () => {
    let finish!: (value: Response) => void;
    mocks.fetch.mockImplementation(() => new Promise<Response>((resolve) => { finish = resolve }));
    const request = Request.get('/api/v1/config/current');
    // 延迟断言：先建 Promise 再推进时序，最后 await，故关闭 valid-expect
    // eslint-disable-next-line vitest/valid-expect
    const rejected = expect(request).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    await vi.waitFor(() => expect(mocks.fetch).toHaveBeenCalledTimes(1));
    mocks.operation.generation += 1;
    finish(response());
    await rejected;
  })

  it('preserves login when a pre-operation refresh fails after the operation has completed', async () => {
    mocks.fetch.mockImplementation(async () => response(401));
    let finishRefresh!: (value: any) => void;
    mocks.user.refreshUserToken.mockImplementation(() => new Promise((resolve) => { finishRefresh = resolve }));
    const request = Request.get('/api/v1/config/current');
    // 延迟断言：先建 Promise 再推进时序，最后 await，故关闭 valid-expect
    // eslint-disable-next-line vitest/valid-expect
    const rejected = expect(request).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    await vi.waitFor(() => expect(mocks.user.refreshUserToken).toHaveBeenCalledTimes(1));
    mocks.operation.generation += 1;
    finishRefresh({ success: false });
    await rejected;
    expect(mocks.user.clearUserData).not.toHaveBeenCalled();
  })
})

describe('pending request accounting', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    mocks.operation.busy = false
    mocks.operation.generation = 0
    vi.clearAllMocks()
    for (const method of ['log', 'error', 'warn', 'groupCollapsed', 'groupEnd'] as const) {
      vi.spyOn(console, method).mockImplementation(() => {})
    }
    mocks.user.token = 'access-token'
    mocks.fetch.mockReset().mockImplementation(async () => response())
    await setAxiosBaseURL(createApiConfig('192.0.2.10'))
    // 清掉上一个用例可能残留的 pending 记录（模块级状态）
    cancelAllPendingRequests()
    mocks.global.loading = false
  })

  afterEach(() => {
    cancelAllPendingRequests()
    setApiConfigRef(null)
    service.defaults.baseURL = ''
    vi.restoreAllMocks()
  })

  /** 直接驱动请求拦截器，避免依赖 fetch 的时序 */
  const beginRequest = (data: Record<string, unknown> = {}) => {
    const onRequest = service.interceptors.request.onFulfilled!
    return onRequest({
      url: '/api/v1/auth/users/_page',
      method: 'post',
      data,
      headers: {},
    })
  }

  /** 直接驱动响应拦截器成功分支 */
  const finishRequest = (config: Partial<RequestConfig>) => {
    const onResponse = service.interceptors.response.onFulfilled!
    return onResponse({
      status: 200,
      statusText: 'OK',
      headers: {},
      data: { code: 200, success: true, message: 'ok', data: [] },
      config,
      request: { responseType: 'json' },
      url: '/api/v1/auth/users/_page',
    })
  }

  it('does not clear the newer request when an earlier same-key request settles', async () => {
    const first = await beginRequest()
    expect(mocks.global.loading).toBe(true)

    const second = await beginRequest()
    expect(mocks.global.loading).toBe(true)

    // 先到的请求收尾：只能删掉自己的记录，不能连带删掉后到者
    await finishRequest(first)
    expect(mocks.global.loading).toBe(true)

    await finishRequest(second)
    expect(mocks.global.loading).toBe(false)
  })

  it('keeps loading until every distinct request settles', async () => {
    const first = await beginRequest({ current: 1 })
    const second = await beginRequest({ current: 2 })
    expect(mocks.global.loading).toBe(true)

    await finishRequest(first)
    expect(mocks.global.loading).toBe(true)

    await finishRequest(second)
    expect(mocks.global.loading).toBe(false)
  })

  it('does not touch global loading for skipGlobalLoading requests', async () => {
    const onRequest = service.interceptors.request.onFulfilled!
    const config = await onRequest({
      url: '/api/v1/auth/users/1',
      method: 'get',
      headers: {},
      skipGlobalLoading: true,
    })
    expect(mocks.global.loading).toBe(false)

    // 未登记 pending 的请求收尾时也不应该把别人的 loading 关掉
    const tracked = await beginRequest()
    expect(mocks.global.loading).toBe(true)
    await finishRequest(config)
    expect(mocks.global.loading).toBe(true)
    await finishRequest(tracked)
    expect(mocks.global.loading).toBe(false)
  })

  it('clears every pending entry when all requests are canceled', async () => {
    await beginRequest({ current: 1 })
    await beginRequest({ current: 2 })
    expect(mocks.global.loading).toBe(true)

    cancelAllPendingRequests()
    expect(mocks.global.loading).toBe(false)
  })

  it('aborts the stale request when the same key is requested again', async () => {
    const first = await beginRequest()
    const second = await beginRequest()

    // 同 key 去抖：先到者被 abort，后到者不受影响
    expect((first as { _abortController: AbortController })._abortController.signal.aborted).toBe(true)
    expect((second as { _abortController: AbortController })._abortController.signal.aborted).toBe(
      false,
    )
  })
})
