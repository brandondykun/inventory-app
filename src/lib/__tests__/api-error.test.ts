import { AxiosError, AxiosHeaders } from "axios";

import { getFieldErrors } from "../api-error";

/** Build an AxiosError with a given response status + body. */
function axiosErr(status: number, data: unknown): AxiosError {
  const err = new AxiosError("failed");
  err.response = {
    status,
    statusText: "",
    data,
    headers: {},
    config: { headers: new AxiosHeaders() },
  };
  return err;
}

describe("getFieldErrors", () => {
  it("returns {} for non-400 errors", () => {
    expect(getFieldErrors(axiosErr(409, { detail: "nope" }))).toEqual({});
  });

  it("returns {} for a bare { detail } message (not a field map)", () => {
    expect(getFieldErrors(axiosErr(400, { detail: "Bad request" }))).toEqual(
      {},
    );
  });

  it("maps DRF field errors to first-message strings", () => {
    const result = getFieldErrors(
      axiosErr(400, { name: ["This field may not be blank."] }),
    );
    expect(result).toEqual({ name: "This field may not be blank." });
  });

  it("unwraps the { error: { detail } } envelope", () => {
    const result = getFieldErrors(
      axiosErr(400, {
        error: {
          status_code: 400,
          detail: { sku: ["Ensure this field has no more than 100 characters."] },
        },
      }),
    );
    expect(result).toEqual({
      sku: "Ensure this field has no more than 100 characters.",
    });
  });
});
