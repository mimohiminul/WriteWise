// server/sockets/collaboration.js

/*
 * ============================================================
 * WRITEWISE - REAL-TIME COLLABORATION
 * ============================================================
 *
 * Supported client events:
 *
 *   join-document
 *   document-change
 *   document-title-change
 *   cursor-move
 *   cursor-leave
 *   typing-start
 *   typing-stop
 *   typing
 *   leave-document
 *
 * Server events:
 *
 *   collaborators-updated
 *   document-state
 *   receive-document-change
 *   receive-cursor
 *   cursor-left
 *   user-typing
 *
 * Important:
 * - Users are identified by userId when available.
 * - Socket ID is also stored because one user can have
 *   multiple browser tabs.
 * - Collaborator list is deduplicated by userId.
 * - Cursor and typing events are sent using socketId,
 *   because each active browser connection needs a unique key.
 * - Document content is synchronized as complete HTML snapshots.
 * ============================================================
 */

const rooms = new Map();

/*
 * rooms structure:
 *
 * Map<
 *   documentId,
 *   Map<
 *     userId,
 *     {
 *       userId,
 *       username,
 *       color,
 *       socketIds: Set<string>,
 *       sockets: Map<string, {
 *         isTyping,
 *         cursor
 *       }>
 *     }
 *   >
 * >
 */


/* ============================================================
 * COLORS
 * ============================================================
 */

const COLORS = [
  '#6c4cf4',
  '#2563eb',
  '#22c55e',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#db2777',
  '#0891b2',
  '#ea580c',
  '#059669'
];

function getColorForUser(userId = '') {
  let hash = 0;

  const value = String(userId);

  for (let i = 0; i < value.length; i++) {
    hash =
      value.charCodeAt(i) +
      ((hash << 5) - hash);
  }

  return COLORS[
    Math.abs(hash) % COLORS.length
  ];
}


/* ============================================================
 * ROOM HELPERS
 * ============================================================
 */

function getRoom(documentId) {
  return rooms.get(String(documentId));
}

function ensureRoom(documentId) {
  const key = String(documentId);

  if (!rooms.has(key)) {
    rooms.set(key, new Map());
  }

  return rooms.get(key);
}


/* ============================================================
 * GET COLLABORATORS
 * ============================================================
 */

function getCollaborators(documentId) {
  const room = getRoom(documentId);

  if (!room) {
    return [];
  }

  const result = [];

  for (const user of room.values()) {
    /*
     * User is considered online if at least one socket
     * is still connected to this document.
     */
    if (user.socketIds.size === 0) {
      continue;
    }

    /*
     * If the same user has multiple tabs, expose only
     * ONE collaborator entry.
     */
    const firstSocketId =
      user.socketIds.values().next().value || null;

    let isTyping = false;

    for (const socketId of user.socketIds) {
      const socketState =
        user.sockets.get(socketId);

      if (socketState?.isTyping) {
        isTyping = true;
        break;
      }
    }

    result.push({
      userId: user.userId,
      socketId: firstSocketId,
      username: user.username,
      userName: user.username,
      name: user.username,
      color: user.color,
      role: 'Editing',
      isTyping
    });
  }

  return result;
}


/* ============================================================
 * BROADCAST COLLABORATOR LIST
 * ============================================================
 */

function broadcastCollaborators(io, documentId) {
  const collaborators =
    getCollaborators(documentId);

  io
    .to(String(documentId))
    .emit(
      'collaborators-updated',
      collaborators
    );
}


/* ============================================================
 * FIND USER ENTRY BY SOCKET
 * ============================================================
 */

function findUserBySocket(
  documentId,
  socketId
) {
  const room = getRoom(documentId);

  if (!room) {
    return null;
  }

  for (const user of room.values()) {
    if (user.socketIds.has(socketId)) {
      return user;
    }
  }

  return null;
}


/* ============================================================
 * ADD SOCKET TO USER
 * ============================================================
 */

function addSocketToRoom({
  documentId,
  userId,
  username,
  socketId
}) {
  const room =
    ensureRoom(documentId);

  const normalizedUserId =
    String(
      userId ||
      `anonymous-${socketId}`
    );

  let user =
    room.get(normalizedUserId);

  /*
   * Existing user:
   * another tab/reconnect.
   */
  if (user) {
    user.username =
      username ||
      user.username ||
      'Anonymous';

    user.socketIds.add(socketId);

    user.sockets.set(
      socketId,
      {
        isTyping: false,
        cursor: null
      }
    );

    return user;
  }

  /*
   * Completely new user.
   */
  user = {
    userId: normalizedUserId,

    username:
      username ||
      'Anonymous',

    color:
      getColorForUser(
        normalizedUserId
      ),

    socketIds:
      new Set([socketId]),

    sockets:
      new Map([
        [
          socketId,
          {
            isTyping: false,
            cursor: null
          }
        ]
      ])
  };

  room.set(
    normalizedUserId,
    user
  );

  return user;
}


/* ============================================================
 * REMOVE SOCKET FROM ROOM
 * ============================================================
 */

function removeSocketFromRoom(
  documentId,
  socketId
) {
  const room =
    getRoom(documentId);

  if (!room) {
    return null;
  }

  let removedUser = null;

  for (const [
    userId,
    user
  ] of room.entries()) {

    if (
      !user.socketIds.has(socketId)
    ) {
      continue;
    }

    user.socketIds.delete(
      socketId
    );

    user.sockets.delete(
      socketId
    );

    /*
     * Only remove collaborator when
     * ALL tabs/sockets of that user
     * have left.
     */
    if (
      user.socketIds.size === 0
    ) {
      removedUser = {
        userId: user.userId,
        username: user.username
      };

      room.delete(userId);
    }

    break;
  }

  /*
   * Remove empty document room.
   */
  if (room.size === 0) {
    rooms.delete(
      String(documentId)
    );
  }

  return removedUser;
}


/* ============================================================
 * REGISTER SOCKET.IO COLLABORATION
 * ============================================================
 */

module.exports = function registerCollaboration(io) {

  io.on(
    'connection',
    (socket) => {

      console.log(
        `🔌 Socket connected: ${socket.id}`
      );

      /*
       * Keep track of documents this socket joined.
       */
      socket.data.joinedDocuments =
        new Set();


      /* ======================================================
       * JOIN DOCUMENT
       * ======================================================
       */

      socket.on(
        'join-document',
        ({
          documentId,
          userId,
          userName,
          username
        } = {}) => {

          if (!documentId) {
            return;
          }

          const normalizedDocumentId =
            String(documentId);

          /*
           * Frontend may send either:
           *
           * userName
           * username
           *
           * Support both.
           */
          const finalUsername =
            userName ||
            username ||
            'Anonymous';

          /*
           * If no userId is supplied, use a
           * socket-specific anonymous ID.
           */
          const finalUserId =
            String(
              userId ||
              `anonymous-${socket.id}`
            );

          /*
           * If this socket was already inside
           * another document room, leave it first.
           */
          for (
            const oldDocumentId
            of socket.data.joinedDocuments
          ) {
            if (
              oldDocumentId !==
              normalizedDocumentId
            ) {
              socket.leave(
                oldDocumentId
              );

              removeSocketFromRoom(
                oldDocumentId,
                socket.id
              );

              broadcastCollaborators(
                io,
                oldDocumentId
              );
            }
          }

          /*
           * Join Socket.IO room.
           */
          socket.join(
            normalizedDocumentId
          );

          /*
           * Add user to our collaboration room.
           */
          const collaborator =
            addSocketToRoom({
              documentId:
                normalizedDocumentId,

              userId:
                finalUserId,

              username:
                finalUsername,

              socketId:
                socket.id
            });

          socket.data.joinedDocuments.add(
            normalizedDocumentId
          );

          console.log(
            `👤 ${finalUsername} joined ${normalizedDocumentId} (${socket.id})`
          );

          /*
           * Send current collaborators
           * to EVERYONE in this document.
           */
          broadcastCollaborators(
            io,
            normalizedDocumentId
          );

          /*
           * Tell the joining user the current
           * in-memory document state if one exists.
           *
           * The normal REST API still loads the actual
           * database document. This state is only useful
           * when another collaborator has already changed
           * the document during this server session.
           */
          const documentState =
            io.__writeWiseDocumentStates?.get(
              normalizedDocumentId
            );

          if (documentState) {
            socket.emit(
              'document-state',
              {
                content:
                  documentState.content || '',

                title:
                  documentState.title ||
                  'Untitled Document'
              }
            );
          }

          /*
           * Make sure collaborator data contains
           * the correct color.
           */
          if (collaborator) {
            collaborator.color =
              collaborator.color ||
              getColorForUser(
                finalUserId
              );
          }
        }
      );


      /* ======================================================
       * DOCUMENT CHANGE
       * ======================================================
       */

      socket.on(
        'document-change',
        ({
          documentId,
          content,
          title,
          userId
        } = {}) => {

          if (!documentId) {
            return;
          }

          const normalizedDocumentId =
            String(documentId);

          /*
           * Make sure the socket is actually
           * inside this document.
           */
          if (
            !socket.data.joinedDocuments.has(
              normalizedDocumentId
            )
          ) {
            return;
          }

          /*
           * Create the in-memory state store
           * on the Socket.IO instance.
           */
          if (
            !io.__writeWiseDocumentStates
          ) {
            io.__writeWiseDocumentStates =
              new Map();
          }

          let state =
            io.__writeWiseDocumentStates.get(
              normalizedDocumentId
            );

          if (!state) {
            state = {
              content: '',
              title: 'Untitled Document'
            };
          }

          /*
           * Update content.
           */
          if (
            typeof content === 'string'
          ) {
            state.content = content;
          }

          /*
           * Update title.
           */
          if (
            typeof title === 'string'
          ) {
            state.title =
              title.trim() ||
              'Untitled Document';
          }

          io.__writeWiseDocumentStates.set(
            normalizedDocumentId,
            state
          );

          /*
           * Stop this user's typing state because
           * actual content has arrived.
           */
          const collaborator =
            findUserBySocket(
              normalizedDocumentId,
              socket.id
            );

          if (collaborator) {
            const socketState =
              collaborator.sockets.get(
                socket.id
              );

            if (socketState) {
              socketState.isTyping = false;
            }
          }

          /*
           * Send updated collaborator typing state.
           */
          broadcastCollaborators(
            io,
            normalizedDocumentId
          );

          /*
           * IMPORTANT:
           * Send to EVERY OTHER USER,
           * NOT back to the sender.
           */
          socket
            .to(normalizedDocumentId)
            .emit(
              'receive-document-change',
              {
                content:
                  state.content,

                title:
                  state.title,

                userId:
                  userId ||
                  collaborator?.userId ||
                  null,

                userName:
                  collaborator?.username ||
                  'Anonymous',

                username:
                  collaborator?.username ||
                  'Anonymous',

                color:
                  collaborator?.color ||
                  '#6c4cf4',

                socketId:
                  socket.id
              }
            );
        }
      );


      /* ======================================================
       * DOCUMENT TITLE CHANGE
       * ======================================================
       */

      socket.on(
        'document-title-change',
        ({
          documentId,
          title
        } = {}) => {

          if (!documentId) {
            return;
          }

          const normalizedDocumentId =
            String(documentId);

          if (
            !io.__writeWiseDocumentStates
          ) {
            io.__writeWiseDocumentStates =
              new Map();
          }

          let state =
            io.__writeWiseDocumentStates.get(
              normalizedDocumentId
            );

          if (!state) {
            state = {
              content: '',
              title: 'Untitled Document'
            };
          }

          state.title =
            String(
              title ||
              'Untitled Document'
            ).trim() ||
            'Untitled Document';

          io.__writeWiseDocumentStates.set(
            normalizedDocumentId,
            state
          );

          const collaborator =
            findUserBySocket(
              normalizedDocumentId,
              socket.id
            );

          socket
            .to(normalizedDocumentId)
            .emit(
              'receive-document-change',
              {
                content:
                  state.content,

                title:
                  state.title,

                userId:
                  collaborator?.userId ||
                  null,

                userName:
                  collaborator?.username ||
                  'Anonymous',

                username:
                  collaborator?.username ||
                  'Anonymous',

                color:
                  collaborator?.color ||
                  '#6c4cf4',

                socketId:
                  socket.id
              }
            );
        }
      );


      /* ======================================================
       * CURSOR MOVE
       * ======================================================
       */

      socket.on(
        'cursor-move',
        ({
          documentId,
          userId,
          userName,
          username,
          position,
          offset,
          index,
          line,
          column,
          x,
          y,
          color
        } = {}) => {

          if (!documentId) {
            return;
          }

          const normalizedDocumentId =
            String(documentId);

          if (
            !socket.data.joinedDocuments.has(
              normalizedDocumentId
            )
          ) {
            return;
          }

          const collaborator =
            findUserBySocket(
              normalizedDocumentId,
              socket.id
            );

          if (!collaborator) {
            return;
          }

          /*
           * Save latest cursor.
           */
          const socketState =
            collaborator.sockets.get(
              socket.id
            );

          if (socketState) {
            socketState.cursor = {
              position:
                position !== undefined
                  ? position
                  : offset ?? null,

              offset:
                offset !== undefined
                  ? offset
                  : position ?? null
            };
          }

          const finalUsername =
            userName ||
            username ||
            collaborator.username ||
            'Anonymous';

          const finalColor =
            color ||
            collaborator.color ||
            getColorForUser(
              collaborator.userId
            );

          /*
           * Broadcast cursor to other users.
           */
          socket
            .to(normalizedDocumentId)
            .emit(
              'receive-cursor',
              {
                socketId:
                  socket.id,

                userId:
                  userId ||
                  collaborator.userId,

                userName:
                  finalUsername,

                username:
                  finalUsername,

                color:
                  finalColor,

                position:
                  position !== undefined
                    ? position
                    : offset ?? null,

                offset:
                  offset !== undefined
                    ? offset
                    : position ?? null,

                index:
                  index !== undefined
                    ? index
                    : null,

                line:
                  line !== undefined
                    ? line
                    : null,

                column:
                  column !== undefined
                    ? column
                    : null,

                x:
                  x !== undefined
                    ? x
                    : null,

                y:
                  y !== undefined
                    ? y
                    : null
              }
            );
        }
      );


      /* ======================================================
       * CURSOR LEAVE
       * ======================================================
       */

      socket.on(
        'cursor-leave',
        ({
          documentId
        } = {}) => {

          if (!documentId) {
            return;
          }

          socket
            .to(String(documentId))
            .emit(
              'cursor-left',
              {
                socketId:
                  socket.id
              }
            );

          const collaborator =
            findUserBySocket(
              String(documentId),
              socket.id
            );

          if (collaborator) {
            const socketState =
              collaborator.sockets.get(
                socket.id
              );

            if (socketState) {
              socketState.cursor =
                null;
            }
          }
        }
      );


      /* ======================================================
       * TYPING START
       * ======================================================
       */

      socket.on(
        'typing-start',
        ({
          documentId,
          userId,
          userName,
          username,
          color
        } = {}) => {

          if (!documentId) {
            return;
          }

          const normalizedDocumentId =
            String(documentId);

          const collaborator =
            findUserBySocket(
              normalizedDocumentId,
              socket.id
            );

          if (!collaborator) {
            return;
          }

          const socketState =
            collaborator.sockets.get(
              socket.id
            );

          if (socketState) {
            socketState.isTyping =
              true;
          }

          const finalUsername =
            userName ||
            username ||
            collaborator.username ||
            'Anonymous';

          const finalColor =
            color ||
            collaborator.color ||
            getColorForUser(
              collaborator.userId
            );

          /*
           * Tell OTHER users who is typing.
           */
          socket
            .to(normalizedDocumentId)
            .emit(
              'user-typing',
              {
                socketId:
                  socket.id,

                userId:
                  userId ||
                  collaborator.userId,

                userName:
                  finalUsername,

                username:
                  finalUsername,

                color:
                  finalColor,

                isTyping:
                  true
              }
            );

          /*
           * Also update collaborator list.
           */
          broadcastCollaborators(
            io,
            normalizedDocumentId
          );
        }
      );


      /* ======================================================
       * TYPING STOP
       * ======================================================
       */

      socket.on(
        'typing-stop',
        ({
          documentId
        } = {}) => {

          if (!documentId) {
            return;
          }

          const normalizedDocumentId =
            String(documentId);

          const collaborator =
            findUserBySocket(
              normalizedDocumentId,
              socket.id
            );

          if (collaborator) {

            const socketState =
              collaborator.sockets.get(
                socket.id
              );

            if (socketState) {
              socketState.isTyping =
                false;
            }

            socket
              .to(normalizedDocumentId)
              .emit(
                'user-typing',
                {
                  socketId:
                    socket.id,

                  userId:
                    collaborator.userId,

                  userName:
                    collaborator.username,

                  username:
                    collaborator.username,

                  color:
                    collaborator.color,

                  isTyping:
                    false
                }
              );
          }

          broadcastCollaborators(
            io,
            normalizedDocumentId
          );
        }
      );


      /* ======================================================
       * GENERIC TYPING EVENT
       * ======================================================
       */

      socket.on(
        'typing',
        ({
          documentId,
          userId,
          userName,
          username,
          color,
          isTyping
        } = {}) => {

          if (!documentId) {
            return;
          }

          const normalizedDocumentId =
            String(documentId);

          const collaborator =
            findUserBySocket(
              normalizedDocumentId,
              socket.id
            );

          if (!collaborator) {
            return;
          }

          const typing =
            Boolean(isTyping);

          const socketState =
            collaborator.sockets.get(
              socket.id
            );

          if (socketState) {
            socketState.isTyping =
              typing;
          }

          const finalUsername =
            userName ||
            username ||
            collaborator.username ||
            'Anonymous';

          const finalColor =
            color ||
            collaborator.color ||
            getColorForUser(
              collaborator.userId
            );

          socket
            .to(normalizedDocumentId)
            .emit(
              'user-typing',
              {
                socketId:
                  socket.id,

                userId:
                  userId ||
                  collaborator.userId,

                userName:
                  finalUsername,

                username:
                  finalUsername,

                color:
                  finalColor,

                isTyping:
                  typing
              }
            );

          broadcastCollaborators(
            io,
            normalizedDocumentId
          );
        }
      );


      /* ======================================================
       * LEAVE DOCUMENT
       * ======================================================
       */

      socket.on(
        'leave-document',
        ({
          documentId
        } = {}) => {

          if (!documentId) {
            return;
          }

          const normalizedDocumentId =
            String(documentId);

          if (
            !socket.data.joinedDocuments.has(
              normalizedDocumentId
            )
          ) {
            return;
          }

          /*
           * Tell other clients to remove:
           *
           * - cursor
           * - typing indicator
           */
          socket
            .to(normalizedDocumentId)
            .emit(
              'cursor-left',
              {
                socketId:
                  socket.id
              }
            );

          socket
            .to(normalizedDocumentId)
            .emit(
              'user-typing',
              {
                socketId:
                  socket.id,

                isTyping:
                  false
              }
            );

          /*
           * Leave Socket.IO room.
           */
          socket.leave(
            normalizedDocumentId
          );

          socket.data.joinedDocuments.delete(
            normalizedDocumentId
          );

          /*
           * Remove this socket from our
           * collaboration state.
           */
          const removedUser =
            removeSocketFromRoom(
              normalizedDocumentId,
              socket.id
            );

          /*
           * Notify remaining users.
           */
          broadcastCollaborators(
            io,
            normalizedDocumentId
          );

          if (removedUser) {
            io
              .to(normalizedDocumentId)
              .emit(
                'user-left',
                {
                  userId:
                    removedUser.userId,

                  username:
                    removedUser.username,

                  userName:
                    removedUser.username,

                  socketId:
                    socket.id
                }
              );
          }

          console.log(
            `👋 ${socket.id} left ${normalizedDocumentId}`
          );
        }
      );


      /* ======================================================
       * DISCONNECT
       * ======================================================
       */

      socket.on(
        'disconnect',
        (reason) => {

          console.log(
            `🔌 Socket disconnected: ${socket.id} (${reason})`
          );

          /*
           * Clean up every document this socket
           * was connected to.
           */
          const joinedDocuments =
            Array.from(
              socket.data.joinedDocuments || []
            );

          for (
            const documentId
            of joinedDocuments
          ) {

            /*
             * Remove cursor.
             */
            socket
              .to(documentId)
              .emit(
                'cursor-left',
                {
                  socketId:
                    socket.id
                }
              );

            /*
             * Remove typing indicator.
             */
            socket
              .to(documentId)
              .emit(
                'user-typing',
                {
                  socketId:
                    socket.id,

                  isTyping:
                    false
                }
              );

            /*
             * Remove socket.
             */
            const removedUser =
              removeSocketFromRoom(
                documentId,
                socket.id
              );

            /*
             * Notify remaining users.
             */
            broadcastCollaborators(
              io,
              documentId
            );

            if (removedUser) {
              io
                .to(documentId)
                .emit(
                  'user-left',
                  {
                    userId:
                      removedUser.userId,

                    username:
                      removedUser.username,

                    userName:
                      removedUser.username,

                    socketId:
                      socket.id
                  }
                );
            }
          }

          socket.data.joinedDocuments.clear();
        }
      );
    }
  );
};