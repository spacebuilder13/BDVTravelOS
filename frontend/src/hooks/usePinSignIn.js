import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { authAPI } from '../services/api';

/**
 * Sign-in steps shared by the current and V16 sign-in pages.
 * step: 'pin' (enter PIN), then, for someone on a starter PIN,
 * 'choose' (pick a new PIN) and 'confirm' (enter it again).
 */
export function usePinSignIn() {
  const navigate = useNavigate();
  const { login, changePin } = useAuth();
  const [staffList, setStaffList] = useState([]);
  const [loadingStaff, setLoadingStaff] = useState(true);
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Set only while someone who signed in with a starter PIN is choosing a new one.
  const [starterPin, setStarterPin] = useState(null);
  const [newPin, setNewPin] = useState(null);

  useEffect(() => {
    authAPI.getStaff()
      .then(res => setStaffList(res.data))
      .catch(() => toast.error('Could not load staff list'))
      .finally(() => setLoadingStaff(false));
  }, []);

  const selectStaff = (staff) => {
    setSelectedStaff(staff);
    setStarterPin(null);
    setNewPin(null);
    setPin('');
    setError('');
  };

  const signIn = async (entered) => {
    if (!selectedStaff) {
      setError('Select your profile first');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const user = await login(selectedStaff.id, entered);
      if (user.must_change_pin) setStarterPin(entered);
      else navigate('/app/dashboard');
    } catch (e) {
      const status = e.response?.status;
      if (status === 429) setError(e.response.data?.detail || 'Too many wrong PINs. Try again later.');
      else if (status === 401) setError('Access denied — incorrect PIN');
      else setError('Could not reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // First entry picks the new PIN, second entry confirms it.
  const chooseNewPin = async (entered) => {
    if (!newPin) {
      if (entered === starterPin) setError('Choose a PIN different from your current one');
      else { setError(''); setNewPin(entered); }
      return;
    }
    if (entered !== newPin) {
      setNewPin(null);
      setError("Those PINs didn't match. Choose your new PIN again.");
      return;
    }
    setLoading(true);
    try {
      await changePin(starterPin, entered);
      toast.success('Your new PIN is saved');
      navigate('/app/dashboard');
    } catch (e) {
      setNewPin(null);
      setError(e.response?.data?.detail || 'Could not save your new PIN. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const submit = (entered) => {
    setPin('');
    return starterPin ? chooseNewPin(entered) : signIn(entered);
  };

  let step = 'pin';
  if (starterPin) step = newPin ? 'confirm' : 'choose';

  return { staffList, loadingStaff, selectedStaff, selectStaff, pin, setPin, submit, loading, error, setError, step };
}
