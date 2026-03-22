# Contributing to Kabbalah Code

Thank you for your interest in contributing to Kabbalah Code! We welcome contributions from the community.

## 🤝 How to Contribute

### Reporting Bugs

1. Check if the bug has already been reported in [Issues](https://github.com/your-username/kabbalah-code/issues)
2. If not, create a new issue with:
   - Clear title and description
   - Steps to reproduce
   - Expected vs actual behavior
   - Screenshots if applicable
   - Environment details (browser, OS, etc.)

### Suggesting Features

1. Check if the feature has been suggested in [Issues](https://github.com/your-username/kabbalah-code/issues)
2. Create a new issue with:
   - Clear description of the feature
   - Use cases and benefits
   - Possible implementation approach

### Pull Requests

1. **Fork the repository**
2. **Create a feature branch**
   ```bash
   git checkout -b feature/amazing-feature
   ```

3. **Make your changes**
   - Follow the code style
   - Add tests if applicable
   - Update documentation

4. **Commit your changes**
   ```bash
   git commit -m 'Add amazing feature'
   ```

5. **Push to your fork**
   ```bash
   git push origin feature/amazing-feature
   ```

6. **Open a Pull Request**
   - Describe your changes
   - Reference related issues
   - Wait for review

## 📝 Code Style

### TypeScript
- Use TypeScript for all new code
- Follow existing patterns
- Add type annotations
- Avoid `any` types

### React Components
- Use functional components
- Use hooks for state management
- Keep components small and focused
- Add proper prop types

### Naming Conventions
- Components: PascalCase (`MyComponent.tsx`)
- Files: kebab-case (`my-utility.ts`)
- Functions: camelCase (`myFunction`)
- Constants: UPPER_SNAKE_CASE (`MY_CONSTANT`)

### Code Organization
```
components/
  ├── dashboard/     # Dashboard-specific components
  ├── ui/           # Reusable UI components
  └── web3/         # Web3-related components

lib/
  ├── api/          # API clients
  ├── utils/        # Utility functions
  └── hooks/        # Custom React hooks
```

## 🧪 Testing

### Before Submitting PR
```bash
# Run linter
npm run lint

# Run tests
npm run test

# Build project
npm run build
```

### Writing Tests
- Add tests for new features
- Update tests for bug fixes
- Aim for good coverage
- Test edge cases

## 📚 Documentation

- Update README.md if needed
- Add JSDoc comments for functions
- Update relevant .md files
- Include examples

## 🔒 Security

- Never commit secrets or API keys
- Use environment variables
- Follow security best practices
- Report security issues privately

## 💬 Communication

- Be respectful and constructive
- Ask questions if unclear
- Provide context in discussions
- Help others when possible

## 📋 Checklist

Before submitting PR, ensure:

- [ ] Code follows style guidelines
- [ ] Tests pass
- [ ] Documentation updated
- [ ] No console.log statements
- [ ] No commented-out code
- [ ] Commit messages are clear
- [ ] PR description is complete

## 🎯 Priority Areas

We especially welcome contributions in:

- Bug fixes
- Performance improvements
- Documentation improvements
- Test coverage
- Accessibility improvements
- UI/UX enhancements

## ❓ Questions?

- Check existing documentation
- Search closed issues
- Ask in discussions
- Contact maintainers

## 📄 License

By contributing, you agree that your contributions will be licensed under the MIT License.

---

Thank you for contributing to Kabbalah Code! ✨
