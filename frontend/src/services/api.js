const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Unable to reach the server. Please verify the backend is running.');
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const error = new Error(
      data?.message || `Request failed with status ${response.status}`
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

export function fetchHealthStatus() {
  return request('/health');
}

export function registerUser({ name, email, password }) {
  return request('/auth/register', {
    method: 'POST',
    body: { name, email, password },
  });
}

export function loginUser({ email, password }) {
  return request('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function logoutUser(token) {
  return request('/auth/logout', {
    method: 'POST',
    token,
  });
}

export function fetchCurrentUser(token) {
  return request('/auth/me', {
    method: 'GET',
    token,
  });
}

export function fetchTasks(token) {
  return request('/tasks', {
    method: 'GET',
    token,
  });
}

export function fetchTaskStats(token) {
  return request('/tasks/stats', {
    method: 'GET',
    token,
  });
}

export function createTask(token, taskData) {
  return request('/tasks', {
    method: 'POST',
    body: taskData,
    token,
  });
}

export function updateTask(token, taskId, taskData) {
  return request(`/tasks/${taskId}`, {
    method: 'PUT',
    body: taskData,
    token,
  });
}

export function deleteTask(token, taskId) {
  return request(`/tasks/${taskId}`, {
    method: 'DELETE',
    token,
  });
}

export function completeTask(token, taskId) {
  return request(`/tasks/${taskId}/complete`, {
    method: 'PATCH',
    token,
  });
}

export function reopenTask(token, taskId) {
  return request(`/tasks/${taskId}/reopen`, {
    method: 'PATCH',
    token,
  });
}

export function fetchUserProfile(token) {
  return request('/users/profile', {
    method: 'GET',
    token,
  });
}

export function updateUserProfile(token, profileData) {
  return request('/users/profile', {
    method: 'PUT',
    body: profileData,
    token,
  });
}

export function changeUserPassword(token, passwordData) {
  return request('/users/change-password', {
    method: 'PATCH',
    body: passwordData,
    token,
  });
}
