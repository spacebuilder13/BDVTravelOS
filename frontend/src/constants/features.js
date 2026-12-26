// The new costing sheet needs the accountant's sign-off before staff use it.
// It stays out of the menu and the app unless the build sets this to "on".
export const NEW_COSTING = process.env.REACT_APP_NEW_COSTING === 'on';
