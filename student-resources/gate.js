if (sessionStorage.getItem('student-resource-access') !== 'granted') {
  location.replace('/student-resources/');
}
