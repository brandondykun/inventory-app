/**
 * Public surface of the auth feature. App-shell code (root layout, protected
 * screens) imports from here; internal files use relative paths.
 */
export { AuthProvider, useAuth } from "./context/AuthContext";
export {
  useLoginMutation,
  useLogoutMutation,
  useRegisterMutation,
} from "./mutations";
export type { User } from "./types";
