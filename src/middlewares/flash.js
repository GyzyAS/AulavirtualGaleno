export function flashMiddleware(request, response, next) {
  response.locals.flash = request.session.flash || null;
  delete request.session.flash;
  request.flash = (type, message) => {
    request.session.flash = { type, message };
  };
  next();
}
