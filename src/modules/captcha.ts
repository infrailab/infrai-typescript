/** client.captcha — captcha verify + widget. */
import type { HttpTransport } from "../transport/http.js";

export interface CaptchaVerifyOptions {
  token: string;
  vendor?: "hcaptcha" | "recaptcha" | "turnstile" | "infrai";
  remote_ip?: string;
  hostname?: string;
  expected_action?: string;
  min_score?: number;
}

export interface CaptchaVerifyResult {
  valid: boolean;
  score?: number;
  vendor: string;
  hostname?: string;
  action?: string;
  challenge_ts?: string;
}

export class CaptchaClient {
  constructor(private readonly t: HttpTransport) {}

  async verify(opts: CaptchaVerifyOptions): Promise<CaptchaVerifyResult> {
    const r = await this.t.request<CaptchaVerifyResult>({
      method: "POST",
      path: "/v1/captcha/verify",
      body: opts,
      module: "captcha",
    });
    return r.data;
  }

  async widget(opts: { vendor?: string; site_key_id?: string }): Promise<{ html: string; script_url: string }> {
    const r = await this.t.request<{ html: string; script_url: string }>({
      method: "POST",
      path: "/v1/captcha/widgets",
      body: opts,
      module: "captcha",
    });
    return r.data;
  }
}
