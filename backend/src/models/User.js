// Data model representing a system user.
class User {
  constructor({
    userId = "",
    name = "",
    jobType = "",
    salary = 0,
    employmentDuration = 0,
    dependents = 0,
  } = {}) {
    const normalizedSalary = Number(salary);
    const normalizedEmploymentDuration = Number(employmentDuration);
    const normalizedDependents = Number(dependents);

    this.userId = userId || "";
    this.name = name || "";
    this.jobType = jobType || "";
    this.salary = Number.isFinite(normalizedSalary) ? normalizedSalary : 0;
    this.employmentDuration = Number.isFinite(normalizedEmploymentDuration)
      ? normalizedEmploymentDuration
      : 0;
    this.dependents = Number.isFinite(normalizedDependents)
      ? normalizedDependents
      : 0;
  }
}

module.exports = User;
